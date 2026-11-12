"use client";

import { Check, ChevronDown, LogOut } from "lucide-react";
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
import { Avatar } from "@/components/shared/field-label";
import { disconnectSocket } from "@/hooks/use-socket";
import { useSession } from "@/hooks/use-session";
import { useI18n } from "@/i18n/provider";
import { api, fetcher } from "@/lib/api";
import type { Role } from "@/types/domain";

type Profiles = { enabled: boolean; profiles: { id: number; name: string; role: Role; title: string | null }[] };

/** Current-user menu; in the prototype it also switches between staff profiles. */
export function ProfileSwitcher() {
  const { user } = useSession();
  const { t } = useI18n();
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
          <Button variant="ghost" className="h-10 gap-2.5 rounded-full ps-1 pe-2.5">
            <Avatar name={user.name} className="size-8" />
            <span className="hidden flex-col items-start leading-tight md:flex">
              <span className="text-[13px] font-semibold">{user.name}</span>
              <span className="text-[11px] text-muted-foreground">{t(`common.role.${user.role}`)}</span>
            </span>
            <ChevronDown className="size-3.5 text-muted-foreground" />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-72">
        {data?.enabled && (
          <>
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs">{t("layout.header.switchProfile")}</DropdownMenuLabel>
              {data.profiles.map((p) => (
                <DropdownMenuItem key={p.id} onClick={() => p.id !== user.id && switchTo(p.id)} className="gap-2.5 py-1.5">
                  <Avatar name={p.name} className="size-7 text-[10px]" />
                  <span className="flex min-w-0 flex-1 flex-col leading-tight">
                    <span className="truncate text-[13px] font-medium">{p.name}</span>
                    <span className="truncate text-[11px] text-muted-foreground">
                      {t(`common.role.${p.role}`)}
                      {p.title ? ` · ${p.title}` : ""}
                    </span>
                  </span>
                  {p.id === user.id && <Check className="size-4 text-primary" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem onClick={logout} className="gap-2 text-danger-fg">
          <LogOut className="size-4 rtl-flip" /> {t("layout.header.signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
