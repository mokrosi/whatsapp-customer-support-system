"use client";

import useSWR from "swr";
import { useSocketEvent } from "@/hooks/use-socket";
import { fetcher } from "@/lib/api";
import type { AppSettings } from "@/types/settings";

/** Settings as returned by GET /api/settings (API key masked). */
export type PublicSettings = Omit<AppSettings, "ai"> & {
  ai: AppSettings["ai"] & { hasApiKey: boolean };
  defaultSystemPrompt: string;
};

export function useAppSettings() {
  const swr = useSWR<PublicSettings>("/api/settings", fetcher);
  useSocketEvent("settings:update", () => void swr.mutate());
  return swr;
}
