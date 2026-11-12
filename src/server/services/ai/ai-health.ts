/**
 * Last known state of the AI model, kept in memory (shared by the custom
 * server and Next.js route handlers via globalThis). Shown in Settings → AI so
 * admins can see when the backup bot is answering instead of the model.
 */
export type AiHealth = {
  lastOkAt: string | null;
  lastErrorAt: string | null;
  lastError: string | null;
  /** True while the latest call failed (the offline bot is answering). */
  failing: boolean;
};

const g = globalThis as unknown as { __aiHealth?: AiHealth };
const state: AiHealth = (g.__aiHealth ??= { lastOkAt: null, lastErrorAt: null, lastError: null, failing: false });

export const AiHealthStore = {
  ok() {
    state.lastOkAt = new Date().toISOString();
    state.failing = false;
  },
  error(message: string) {
    state.lastErrorAt = new Date().toISOString();
    state.lastError = message.slice(0, 300);
    state.failing = true;
  },
  get(): AiHealth {
    return { ...state };
  },
};
