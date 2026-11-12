"use client";

import { OctagonAlert } from "lucide-react";
import Link from "next/link";
import useSWR from "swr";
import { useSocketConnected, useSocketEvent } from "@/hooks/use-socket";
import { useI18n } from "@/i18n/provider";
import { fetcher } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { WhatsAppState } from "@/types/api";

const WA_TONE: Record<WhatsAppState["status"], string> = {
  connected: "bg-open",
  connecting: "bg-queued animate-pulse",
  qr: "bg-queued",
  disconnected: "bg-danger",
  disabled: "bg-closed",
};

function Pill({ dot, label, href }: { dot: string; label: string; href?: string }) {
  const body = (
    <span className="inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full border bg-card px-2.5 text-[11px] text-muted-foreground">
      <span className={cn("size-2 rounded-full", dot)} />
      {label}
    </span>
  );
  return href ? (
    <Link href={href} className="hover:opacity-80">
      {body}
    </Link>
  ) : (
    body
  );
}

/** Live-socket and WhatsApp connection pills. */
export function SystemIndicators({ canConfigure }: { canConfigure: boolean }) {
  const { t } = useI18n();
  const connected = useSocketConnected();
  const { data: wa, mutate } = useSWR<WhatsAppState>("/api/whatsapp", fetcher);
  useSocketEvent("wa:state", (s) => void mutate(s, { revalidate: false }));

  return (
    <div className="hidden items-center gap-2 lg:flex">
      <Pill
        dot={connected ? "bg-open" : "bg-queued animate-pulse"}
        label={connected ? t("layout.header.live") : t("layout.header.reconnecting")}
      />
      {wa && (
        <Pill
          dot={WA_TONE[wa.status]}
          label={t(`layout.whatsapp.${wa.status}`)}
          href={canConfigure ? "/settings?tab=whatsapp" : undefined}
        />
      )}
    </div>
  );
}

type SettingsLite = { ai: { killSwitch: boolean } };

/** Red strip shown on every page while the emergency AI kill switch is on. */
export function KillSwitchBanner() {
  const { t } = useI18n();
  const { data, mutate } = useSWR<SettingsLite>("/api/settings", fetcher);
  useSocketEvent("settings:update", () => void mutate());
  if (!data?.ai.killSwitch) return null;
  return (
    <div className="flex items-center gap-3 border-b border-danger/30 bg-danger/10 px-4 py-2 text-[13px] text-danger-fg">
      <OctagonAlert className="size-4 shrink-0" />
      <span className="font-semibold">{t("layout.killSwitch.title")}</span>
      <span className="opacity-80">{t("layout.killSwitch.body")}</span>
    </div>
  );
}
