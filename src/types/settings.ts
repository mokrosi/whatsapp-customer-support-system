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
};

export type RoutingSettings = {
  reopenWindowHours: number;
  defaultMaxChats: number;
};

export type MessagingSettings = {
  companyName: string;
  sendClosingMessage: boolean;
  closingMessage: string;
  ratingThanksMessage: string;
  handoffMessage: string;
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
