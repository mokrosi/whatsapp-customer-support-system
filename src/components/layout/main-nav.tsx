"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "@/hooks/use-session";
import { cn } from "@/lib/utils";
import type { Role } from "@/types/domain";

const LINKS: { href: string; label: string; roles?: Role[] }[] = [
  { href: "/inbox", label: "Inbox" },
  { href: "/tickets", label: "Tickets" },
  { href: "/dashboard", label: "Dashboard", roles: ["admin", "supervisor"] },
  { href: "/quick-replies", label: "Quick Replies" },
  { href: "/knowledge", label: "Knowledge Base" },
  { href: "/orders", label: "Orders" },
  { href: "/simulator", label: "Simulator" },
  { href: "/settings", label: "Settings", roles: ["admin"] },
];

export function MainNav() {
  const pathname = usePathname();
  const { user } = useSession();
  return (
    <nav className="flex h-full items-stretch overflow-x-auto scrollbar-thin" aria-label="Main">
      {LINKS.filter((l) => !l.roles || l.roles.includes(user.role)).map((l) => {
        const active = pathname === l.href || pathname.startsWith(`${l.href}/`);
        return (
          <Link
            key={l.href}
            href={l.href}
            className={cn(
              "flex items-center whitespace-nowrap border-b-2 px-3 text-[13px] transition-colors",
              active
                ? "border-foreground font-semibold text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
