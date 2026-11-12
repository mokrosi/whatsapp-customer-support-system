"use client";

import { Bot, Clock, MessageSquareText, Settings, ShieldAlert, Smartphone, Users, type LucideIcon } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { useSession } from "@/hooks/use-session";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import { AiSection } from "./ai-section";
import { HoursSection } from "./hours-section";
import { MessagesSection } from "./messages-section";
import { StaffSection } from "./staff-section";
import { WhatsAppSection } from "./whatsapp-section";

type SectionKey = "whatsapp" | "ai" | "staff" | "hours" | "messages";

const SECTIONS: { key: SectionKey; icon: LucideIcon; tone: string; render: () => ReactNode }[] = [
  { key: "whatsapp", icon: Smartphone, tone: "bg-open/12 text-open-fg", render: () => <WhatsAppSection /> },
  { key: "ai", icon: Bot, tone: "bg-ai/12 text-ai-fg", render: () => <AiSection /> },
  { key: "staff", icon: Users, tone: "bg-hold/12 text-hold-fg", render: () => <StaffSection /> },
  { key: "hours", icon: Clock, tone: "bg-queued/15 text-queued-fg", render: () => <HoursSection /> },
  { key: "messages", icon: MessageSquareText, tone: "bg-primary/12 text-primary", render: () => <MessagesSection /> },
];

/** Page 5 — system configuration (admin only), with a vertical section menu. */
export function SettingsWorkspace() {
  const { isAdmin } = useSession();
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const active = SECTIONS.find((s) => s.key === params.get("tab")) ?? SECTIONS[0];

  if (!isAdmin) {
    return (
      <div className="flex h-full items-center justify-center">
        <EmptyState icon={ShieldAlert} title={t("common.errors.adminOnly")} />
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader icon={Settings} title={t("settings.page.title")} description={t("settings.page.description")} />
      <div className="mx-auto grid w-full max-w-[1400px] flex-1 gap-6 p-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <nav aria-label={t("settings.page.title")} className="lg:sticky lg:top-6 lg:self-start">
          <ul className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
            {SECTIONS.map((s) => {
              const on = s.key === active.key;
              return (
                <li key={s.key} className="shrink-0">
                  <button
                    onClick={() => router.replace(`${pathname}?tab=${s.key}`, { scroll: false })}
                    aria-current={on ? "page" : undefined}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start transition-colors",
                      on ? "bg-card shadow-xs ring-1 ring-border" : "hover:bg-muted",
                    )}
                  >
                    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", s.tone)}>
                      <s.icon className="size-[18px]" />
                    </span>
                    <span className="min-w-0">
                      <span className={cn("block text-[13px]", on ? "font-semibold" : "font-medium")}>
                        {t(`settings.nav.${s.key}.title`)}
                      </span>
                      <span className="hidden truncate text-xs text-muted-foreground lg:block">
                        {t(`settings.nav.${s.key}.hint`)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="min-w-0">{active.render()}</div>
      </div>
    </div>
  );
}
