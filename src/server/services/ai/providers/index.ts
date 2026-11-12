import type { AiSettings } from "@/types/settings";
import { OpenAICompatibleProvider } from "./openai-compatible";
import type { ChatProvider } from "./types";

export function isAiConfigured(cfg: AiSettings) {
  return Boolean(cfg.baseUrl && cfg.model);
}

/**
 * Returns the chat provider for the current settings, or null when no model is
 * configured (the rule-based fallback bot is used instead).
 * Add new adapters here (e.g. a native SDK) by switching on `cfg.preset`.
 */
export function getProvider(cfg: AiSettings): ChatProvider | null {
  if (!isAiConfigured(cfg)) return null;
  return new OpenAICompatibleProvider(cfg);
}

export type { ChatMessage, ChatProvider, ToolCall, ToolDefinition } from "./types";
