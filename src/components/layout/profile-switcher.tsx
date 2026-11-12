"use client";

import { ChevronsUpDown, LogOut } from "lucide-react";
import useSWR from "swr";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Monogram } from "@/components/shared/field-label";
import { disconnectSocket } from "@/hooks/use-socket";
import { useSession } from "@/hooks/use-session";
import { api, fetcher } from "@/lib/api";
import { initials, ROLE_LABEL } from "@/lib/format";
import type { Role } from "@/types/domain";

type Profiles = { enabled: boolean; profiles: { id: number; name: string; role: Role; title: string | null }[] };

/**
 * Current user menu. In the prototype it also lists every staff profile so a
 * tester can jump between the 7 accounts in one click.
 */
export function ProfileSwitcher() {
  const { user } = useSession();
  const { data } = useSWR<Profiles>("/api/staff/profiles", fetcher);

  async function switchTo(id: number) {
    try {
      await api.post(`/api/auth/switch/${id}`);
      disconnectSocket();
      window.location.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function logout() {
    await api.post("/api/auth/logout");
    disconnectSocket();
    // Full reload on purpose: drops all client state and the socket.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/login";
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="outline" size="sm" className="h-8 gap-2 pl-1 pr-2">
            <Monogram text={initials(user.name)} className="size-6" />
            <span className="hidden flex-col items-start leading-tight sm:flex">
              <span className="text-xs font-semibold">{user.name}</span>
              <span className="text-[10px] text-muted-foreground">{ROLE_LABEL[user.role]}</span>
            </span>
            <ChevronsUpDown className="size-3.5 text-muted-foreground" />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-64">
        {data?.enabled && (
          <>
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-[10px] uppercase tracking-wider">Switch profile (testing)</DropdownMenuLabel>
              {data.profiles.map((p) => (
                <DropdownMenuItem key={p.id} onClick={() => p.id !== user.id && switchTo(p.id)} className="gap-2">
                  <Monogram text={initials(p.name)} className="size-6" />
                  <span className="flex min-w-0 flex-1 flex-col leading-tight">
                    <span className="truncate text-xs font-medium">{p.name}</span>
                    <span className="truncate text-[10px] text-muted-foreground">
                      {ROLE_LABEL[p.role]}
                      {p.title ? ` · ${p.title}` : ""}
                    </span>
                  </span>
                  {p.id === user.id && <span className="text-[10px] font-semibold">CURRENT</span>}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem onClick={logout} className="gap-2">
          <LogOut className="size-3.5" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
