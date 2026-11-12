"use client";

import Link from "next/link";
import useSWR from "swr";
import { useState } from "react";
import { useSocketConnected, useSocketEvent } from "@/hooks/use-socket";
import { fetcher } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { WhatsAppState } from "@/types/api";

const WA_LABEL: Record<WhatsAppState["status"], string> = {
  connected: "WhatsApp connected",
  connecting: "WhatsApp connecting",
  qr: "WhatsApp: scan QR",
  disconnected: "WhatsApp disconnected",
  disabled: "WhatsApp off",
};

function Indicator({ on, label, href }: { on: boolean; label: string; href?: string }) {
  const body = (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[11px] text-muted-foreground">
      <span className={cn("size-2 rounded-full border border-foreground", on ? "bg-foreground" : "bg-transparent")} />
      {label}
    </span>
  );
  return href ? (
    <Link href={href} className="hover:underline">
      {body}
    </Link>
  ) : (
    body
  );
}

/** WhatsApp link status, live-socket status and the AI kill-switch banner. */
export function SystemIndicators({ canConfigure }: { canConfigure: boolean }) {
  const connected = useSocketConnected();
  const { data: wa, mutate } = useSWR<WhatsAppState>("/api/whatsapp", fetcher);
  useSocketEvent("wa:state", (s) => void mutate(s, { revalidate: false }));

  return (
    <div className="hidden items-center gap-4 lg:flex">
      <Indicator on={connected} label={connected ? "Live" : "Reconnecting"} />
      {wa && (
        <Indicator
          on={wa.status === "connected"}
          label={WA_LABEL[wa.status]}
          href={canConfigure ? "/settings?tab=whatsapp" : undefined}
        />
      )}
    </div>
  );
}

type SettingsLite = { ai: { killSwitch: boolean } };

/** Full-width hatched strip shown while the emergency AI kill switch is on. */
export function KillSwitchBanner() {
  const { data, mutate } = useSWR<SettingsLite>("/api/settings", fetcher);
  const [, force] = useState(0);
  useSocketEvent("settings:update", () => {
    void mutate();
    force((n) => n + 1);
  });
  if (!data?.ai.killSwitch) return null;
  return (
    <div className="flex items-center gap-3 border-b border-foreground bg-foreground px-4 py-1 text-xs text-background">
      <span className="bg-hatch h-3 w-10 shrink-0 rounded-[2px] border border-background" />
      <span className="font-semibold uppercase tracking-wider">AI kill switch engaged</span>
      <span className="text-background/70">All incoming WhatsApp messages go straight to human queues.</span>
    </div>
  );
}
