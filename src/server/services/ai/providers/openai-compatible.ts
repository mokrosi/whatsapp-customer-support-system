import OpenAI from "openai";
import type { ChatCompletionMessageParam, ChatCompletionTool } from "openai/resources/chat/completions";
import type { AiSettings } from "@/types/settings";
import type { ChatMessage, ChatProvider, ChatRequest, ChatResponse, ToolCall } from "./types";

/**
 * Works with any server that speaks the OpenAI Chat Completions API:
 * Qwen (Alibaba Model Studio / DashScope), OpenRouter, OpenAI, Ollama, vLLM,
 * LM Studio, DeepSeek, Groq, etc.
 */
export class OpenAICompatibleProvider implements ChatProvider {
  readonly name: string;
  private client: OpenAI;

  constructor(private cfg: AiSettings) {
    this.name = `${cfg.preset}:${cfg.model}`;
    this.client = new OpenAI({
      baseURL: cfg.baseUrl,
      apiKey: cfg.apiKey || "not-needed",
      timeout: 45_000,
      maxRetries: 1,
    });
  }

  async chat(req: ChatRequest): Promise<ChatResponse> {
    const body: Record<string, unknown> = {
      model: this.cfg.model,
      messages: req.messages.map(toOpenAIMessage),
      temperature: req.temperature ?? this.cfg.temperature,
      max_tokens: req.maxTokens ?? 800,
    };
    if (req.tools?.length) {
      body.tools = req.tools.map<ChatCompletionTool>((t) => ({
        type: "function",
        function: { name: t.name, description: t.description, parameters: t.parameters },
      }));
      body.tool_choice = "auto";
    }
    // Qwen3 hybrid-thinking models: thinking must be off for non-streaming calls.
    if (this.cfg.preset === "qwen") body.enable_thinking = false;

    const res = await this.client.chat.completions.create(
      body as unknown as OpenAI.Chat.ChatCompletionCreateParamsNonStreaming,
    );
    const choice = res.choices[0];
    const msg = choice?.message;
    // Some gateways (e.g. free OpenRouter models) return an error as normal text
    // like "[Assistant reply unavailable due to model error.]" — never send that.
    const raw = msg?.content?.trim() ?? "";
    if ((choice?.finish_reason as string | undefined) === "error" || isErrorPlaceholder(raw)) {
      throw new Error(`Model returned an error instead of a reply: ${raw.slice(0, 120) || "empty"}`);
    }
    const toolCalls: ToolCall[] = (msg?.tool_calls ?? [])
      .filter((c) => c.type === "function")
      .map((c) => ({
        id: c.id,
        name: c.function.name,
        arguments: safeJson(c.function.arguments),
      }));
    return { content: stripThinking(msg?.content ?? null), toolCalls };
  }
}

function toOpenAIMessage(m: ChatMessage): ChatCompletionMessageParam {
  switch (m.role) {
    case "tool":
      return { role: "tool", tool_call_id: m.toolCallId, content: m.content };
    case "assistant":
      return {
        role: "assistant",
        content: m.content,
        ...(m.toolCalls?.length
          ? {
              tool_calls: m.toolCalls.map((c) => ({
                id: c.id,
                type: "function" as const,
                function: { name: c.name, arguments: JSON.stringify(c.arguments) },
              })),
            }
          : {}),
      };
    default:
      return { role: m.role, content: m.content };
  }
}

/** "[Assistant reply unavailable due to model error.]" and similar bracketed notices. */
function isErrorPlaceholder(s: string) {
  return /^\[[^\]]{0,160}(unavailable|error|failed|rate.?limit|try again)[^\]]{0,160}\]$/i.test(s);
}

function safeJson(s: string): Record<string, unknown> {
  try {
    const v = JSON.parse(s || "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

/** Some reasoning models inline <think>…</think>; never send that to customers. */
function stripThinking(s: string | null) {
  if (!s) return s;
  return s.replace(/<think>[\s\S]*?<\/think>/gi, "").trim() || null;
}
