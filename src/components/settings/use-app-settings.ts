"use client";

import useSWR from "swr";
import { useSocketEvent } from "@/hooks/use-socket";
import { fetcher } from "@/lib/api";
import type { AppSettings } from "@/types/settings";

/** Settings as returned by GET /api/settings (API key masked). */
export type PublicSettings = Omit<AppSettings, "ai"> & {
  ai: AppSettings["ai"] & { hasApiKey: boolean };
  defaultSystemPrompt: string;
  /** In-memory status of the AI model (failing = the backup bot is answering). */
  aiHealth?: { lastOkAt: string | null; lastErrorAt: string | null; lastError: string | null; failing: boolean };
};

export function useAppSettings() {
  const swr = useSWR<PublicSettings>("/api/settings", fetcher);
  useSocketEvent("settings:update", () => void swr.mutate());
  return swr;
}
