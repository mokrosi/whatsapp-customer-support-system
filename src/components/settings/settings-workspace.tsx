"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { useSession } from "@/hooks/use-session";
import { cn } from "@/lib/utils";
import { AiSection } from "./ai-section";
import { HoursSection } from "./hours-section";
import { MessagesSection } from "./messages-section";
import { StaffSection } from "./staff-section";
import { WhatsAppSection } from "./whatsapp-section";

const TABS = [
  { key: "whatsapp", label: "WhatsApp", render: () => <WhatsAppSection /> },
  { key: "ai", label: "AI Control", render: () => <AiSection /> },
  { key: "staff", label: "Staff & Departments", render: () => <StaffSection /> },
  { key: "hours", label: "Hours & Routing", render: () => <HoursSection /> },
  { key: "messages", label: "Messages", render: () => <MessagesSection /> },
] as const;

type TabKey = (typeof TABS)[number]["key"];

/** Page 5 — system configuration (admin only). */
export function SettingsWorkspace() {
  const { isAdmin } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const requested = params.get("tab") as TabKey | null;
  const active = TABS.find((t) => t.key === requested) ?? TABS[0];

  if (!isAdmin) {
    return (
      <div className="flex h-full items-center justify-center">
        <EmptyState title="Admins only" hint="System configuration and WhatsApp pairing are restricted to the admin account." />
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader title="System configuration" description="WhatsApp pairing, AI behaviour, team structure and automatic messages." />
      <div className="flex gap-0 overflow-x-auto border-b px-5" role="tablist" aria-label="Settings sections">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={active.key === t.key}
            onClick={() => router.replace(`${pathname}?tab=${t.key}`, { scroll: false })}
            className={cn(
              "whitespace-nowrap border-b-2 px-3 py-2 text-[13px]",
              active.key === t.key
                ? "border-foreground font-semibold text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="flex-1 bg-muted/30 p-5">{active.render()}</div>
    </div>
  );
}
