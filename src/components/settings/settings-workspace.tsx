"use client";

import { Bot, Clock, MessageSquareText, ShieldAlert, Smartphone, Users, type LucideIcon } from "lucide-react";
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

const SECTIONS: { key: SectionKey; icon: LucideIcon; render: () => ReactNode }[] = [
  { key: "whatsapp", icon: Smartphone, render: () => <WhatsAppSection /> },
  { key: "ai", icon: Bot, render: () => <AiSection /> },
  { key: "staff", icon: Users, render: () => <StaffSection /> },
  { key: "hours", icon: Clock, render: () => <HoursSection /> },
  { key: "messages", icon: MessageSquareText, render: () => <MessagesSection /> },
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
      <PageHeader title={t("settings.page.title")} description={t("settings.page.description")} />
      <div className="mx-auto grid w-full max-w-[1400px] flex-1 gap-4 p-4 lg:grid-cols-[230px_minmax(0,1fr)]">
        <nav aria-label={t("settings.page.title")} className="lg:sticky lg:top-4 lg:self-start">
          <ul className="flex gap-0.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
            {SECTIONS.map((s) => {
              const on = s.key === active.key;
              return (
                <li key={s.key} className="shrink-0">
                  <button
                    onClick={() => router.replace(`${pathname}?tab=${s.key}`, { scroll: false })}
                    aria-current={on ? "page" : undefined}
                    className={cn(
                      "relative flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-start transition-colors",
                      on ? "bg-accent text-accent-foreground" : "hover:bg-muted",
                    )}
                  >
                    {on && <span className="absolute inset-y-1.5 start-0 w-0.5 rounded-full bg-primary" />}
                    <s.icon className={cn("mt-0.5 size-4 shrink-0", on ? "text-primary" : "text-muted-foreground")} />
                    <span className="min-w-0">
                      <span className={cn("block text-[13px]", on ? "font-semibold" : "font-medium")}>
                        {t(`settings.nav.${s.key}.title`)}
                      </span>
                      <span className="hidden truncate text-[11px] text-muted-foreground lg:block">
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
