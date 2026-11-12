"use client";

import {
  ChartColumn,
  Users,
  BookOpen,
  ChevronsLeft,
  LayoutDashboard,
  MessagesSquare,
  Settings,
  Smartphone,
  Ticket,
  Zap,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useSession } from "@/hooks/use-session";
import { useInbox } from "@/hooks/use-tickets";
import { useI18n } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/translate";
import { cn } from "@/lib/utils";
import type { Role } from "@/types/domain";

type NavItem = { href: string; label: MessageKey; icon: LucideIcon; roles?: Role[] };

const NAV: NavItem[] = [
  { href: "/inbox", label: "layout.nav.inbox", icon: MessagesSquare },
  { href: "/tickets", label: "layout.nav.tickets", icon: Ticket },
  { href: "/customers", label: "layout.nav.customers", icon: Users },
  { href: "/dashboard", label: "layout.nav.dashboard", icon: LayoutDashboard, roles: ["admin", "supervisor"] },
  { href: "/analytics", label: "layout.nav.analytics", icon: ChartColumn, roles: ["admin", "supervisor"] },
  { href: "/quick-replies", label: "layout.nav.quickReplies", icon: Zap },
  { href: "/knowledge", label: "layout.nav.knowledge", icon: BookOpen },
  { href: "/simulator", label: "layout.nav.simulator", icon: Smartphone },
  { href: "/settings", label: "layout.nav.settings", icon: Settings, roles: ["admin"] },
];

// Collapsed state lives in localStorage (per browser).
const KEY = "wsd_nav_collapsed";
const listeners = new Set<() => void>();
const collapsedStore = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  get() {
    try {
      return localStorage.getItem(KEY) === "1";
    } catch {
      return false;
    }
  },
  set(v: boolean) {
    try {
      localStorage.setItem(KEY, v ? "1" : "0");
    } catch {
      /* private mode */
    }
    listeners.forEach((l) => l());
  },
};

/** Dark navigation rail on the start side (left in English, right in Arabic). */
export function Sidebar() {
  const pathname = usePathname();
  const { user } = useSession();
  const { t } = useI18n();
  const { data: inbox } = useInbox();
  const collapsed = useSyncExternalStore(collapsedStore.subscribe, collapsedStore.get, () => false);

  const badges: Record<string, number> = {
    "/inbox": (inbox?.mine.reduce((n, x) => n + x.unreadCount, 0) ?? 0) + (inbox?.queue.length ?? 0),
  };

  return (
    <aside
      className={cn(
        "flex shrink-0 flex-col bg-sidebar text-sidebar-foreground transition-[width] duration-200",
        collapsed ? "w-14" : "w-52",
      )}
    >
      <div className={cn("flex h-12 items-center gap-2.5 px-4", collapsed && "justify-center px-0")}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" className="size-7 shrink-0" />
        {!collapsed && <span className="truncate text-sm font-semibold text-sidebar-accent-foreground">{t("common.appName")}</span>}
      </div>

      <nav className="flex flex-1 flex-col gap-0.5 px-2 py-2" aria-label="Main">
        {NAV.filter((n) => !n.roles || n.roles.includes(user.role)).map((n) => {
          const active = pathname === n.href || pathname.startsWith(`${n.href}/`);
          const badge = badges[n.href] ?? 0;
          const link = (
            <Link
              href={n.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors",
                collapsed && "justify-center px-0",
                active
                  ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                  : "hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
              )}
            >
              {active && <span className="absolute inset-y-2 start-0 w-0.5 rounded-full bg-sidebar-primary" />}
              <n.icon className={cn("size-4 shrink-0", active && "text-sidebar-primary")} />
              {!collapsed && <span className="flex-1 truncate">{t(n.label)}</span>}
              {badge > 0 && (
                <span
                  className={cn(
                    "tabular min-w-4 rounded-full bg-sidebar-primary px-1 text-center text-[10px] font-semibold leading-4 text-sidebar-primary-foreground",
                    collapsed && "absolute end-1 top-1",
                  )}
                >
                  {badge}
                </span>
              )}
            </Link>
          );
          return collapsed ? (
            <Tooltip key={n.href}>
              <TooltipTrigger render={link} />
              <TooltipContent side="right">{t(n.label)}</TooltipContent>
            </Tooltip>
          ) : (
            <div key={n.href}>{link}</div>
          );
        })}
      </nav>

      <button
        onClick={() => collapsedStore.set(!collapsed)}
        className={cn(
          "m-2 flex h-8 items-center gap-2.5 rounded-md px-2.5 text-xs hover:bg-sidebar-accent/60",
          collapsed && "justify-center px-0",
        )}
        aria-label={collapsed ? t("layout.nav.expand") : t("layout.nav.collapse")}
      >
        <ChevronsLeft className={cn("size-4 shrink-0 rtl-flip", collapsed && "rotate-180")} />
        {!collapsed && <span>{t("layout.nav.collapse")}</span>}
      </button>
    </aside>
  );
}
