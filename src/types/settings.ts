export type AiProviderPreset = "qwen" | "openrouter" | "openai" | "ollama" | "custom";

export type AiSettings = {
  /** Emergency kill switch: when true the AI never replies; everything goes to humans. */
  killSwitch: boolean;
  preset: AiProviderPreset;
  /** OpenAI-compatible base URL, e.g. https://dashscope-intl.aliyuncs.com/compatible-mode/v1 */
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
  /** Editable instructions, personality and rules. */
  systemPrompt: string;
  /** Consecutive "did not understand" replies before escalating. */
  maxFailedAttempts: number;
  /** Close a bot conversation as "solved by AI" after this many idle minutes. */
  idleCloseMinutes: number;
};

export type DayHours = { enabled: boolean; open: string; close: string };

export type BusinessHoursSettings = {
  timezone: string;
  /** Index 0 = Sunday … 6 = Saturday. */
  days: DayHours[];
  outOfHoursMessage: string;
  outOfHoursMessageAr: string;
};

export type RoutingSettings = {
  reopenWindowHours: number;
  defaultMaxChats: number;
};

/**
 * Customer-facing WhatsApp texts. Each has an English and an Arabic version;
 * the customer's language (detected from their messages) picks which is sent.
 * Placeholders: {{agent}}, {{company}}, {{ticket}}, {{hours}}.
 */
export type MessagingSettings = {
  companyName: string;
  /** Name the assistant introduces itself with, e.g. "Saif". */
  agentName: string;
  agentNameAr: string;
  /** First-contact greeting with the department menu. */
  welcomeEnabled: boolean;
  /** "buttons": WhatsApp interactive buttons/list; "text": numbered text menu. */
  menuStyle: "buttons" | "text";
  /** Label of the button that opens the option list (WhatsApp limit: 20 chars). */
  menuButtonLabel: string;
  menuButtonLabelAr: string;
  welcomeMessage: string;
  welcomeMessageAr: string;
  menuHint: string;
  menuHintAr: string;
  askQuestionLabel: string;
  askQuestionLabelAr: string;
  faqPrompt: string;
  faqPromptAr: string;
  sendClosingMessage: boolean;
  closingMessage: string;
  closingMessageAr: string;
  ratingThanksMessage: string;
  ratingThanksMessageAr: string;
  handoffMessage: string;
  handoffMessageAr: string;
  /** Sent (optionally) when staff transfer the chat back to the AI. */
  backToAiMessage: string;
  backToAiMessageAr: string;
  /**
   * Greeting from a staff member when a chat becomes theirs (take over, claim,
   * transfer, auto-assignment). "suggest" shows a one-click suggestion in the
   * inbox, "auto" sends it automatically, "off" does nothing.
   * Placeholders: {{customer}} {{agent}} {{company}} {{ticket}}.
   */
  staffGreetingMode: "suggest" | "auto" | "off";
  staffGreeting: string;
  staffGreetingAr: string;
};

export type AppSettings = {
  ai: AiSettings;
  businessHours: BusinessHoursSettings;
  routing: RoutingSettings;
  messaging: MessagingSettings;
};

export const AI_PRESETS: Record<AiProviderPreset, { label: string; baseUrl: string; modelHint: string }> = {
  qwen: {
    label: "Qwen (Alibaba Cloud Model Studio)",
    baseUrl: "https://dashscope-intl.aliyuncs.com/compatible-mode/v1",
    modelHint: "qwen-plus",
  },
  openrouter: {
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    modelHint: "qwen/qwen3-235b-a22b",
  },
  openai: { label: "OpenAI", baseUrl: "https://api.openai.com/v1", modelHint: "gpt-4.1-mini" },
  ollama: { label: "Ollama (local)", baseUrl: "http://localhost:11434/v1", modelHint: "qwen3:8b" },
  custom: { label: "Custom OpenAI-compatible", baseUrl: "", modelHint: "" },
};
