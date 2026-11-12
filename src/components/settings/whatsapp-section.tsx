"use client";

import { CheckCircle2, Loader2, LogOut, QrCode, RotateCw, Unplug, WifiOff, type LucideIcon } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/shared/page-header";
import { useSocketEvent } from "@/hooks/use-socket";
import { useI18n } from "@/i18n/provider";
import { api, fetcher } from "@/lib/api";
import { formatPhone } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { WhatsAppState } from "@/types/api";

type Status = WhatsAppState["status"];

const TONE: Record<Status, { card: string; icon: string; Icon: LucideIcon }> = {
  connected: { card: "bg-open/10 ring-open/30", icon: "bg-open text-white", Icon: CheckCircle2 },
  connecting: { card: "bg-queued/12 ring-queued/35", icon: "bg-queued text-white", Icon: Loader2 },
  qr: { card: "bg-queued/12 ring-queued/35", icon: "bg-queued text-white", Icon: QrCode },
  disconnected: { card: "bg-danger/10 ring-danger/30", icon: "bg-danger text-white", Icon: WifiOff },
  disabled: { card: "bg-closed/12 ring-closed/30", icon: "bg-closed text-white", Icon: Unplug },
};

/** WhatsApp pairing: live status, QR code, restart / re-pair. */
export function WhatsAppSection() {
  const { t, fmt } = useI18n();
  const { data, mutate } = useSWR<WhatsAppState>("/api/whatsapp", fetcher);
  useSocketEvent("wa:state", (s) => void mutate(s, { revalidate: false }));
  const [busy, setBusy] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  async function act(action: "restart" | "logout") {
    setBusy(true);
    try {
      const state = await api.post<WhatsAppState>("/api/whatsapp", { action });
      await mutate(state, { revalidate: false });
      toast.success(action === "logout" ? t("settings.whatsapp.loggedOut") : t("settings.whatsapp.restarted"));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
      setConfirmLogout(false);
    }
  }

  const status: Status = data?.status ?? "connecting";
  const tone = TONE[status];
  const phone = data?.me ? data.me.id.split("@")[0].split(":")[0] : null;

  return (
    <div className="space-y-5">
      {/* Status banner */}
      <section className={cn("flex flex-wrap items-center gap-4 rounded-xl p-5 ring-1 ring-inset", tone.card)}>
        <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-full", tone.icon)}>
          <tone.Icon className={cn("size-6", status === "connecting" && "animate-spin")} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold">{t(`settings.whatsapp.status.${status}`)}</h2>
          <p className="text-[13px] text-muted-foreground">{t(`settings.whatsapp.statusHint.${status}`)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" className="gap-1.5 bg-card" onClick={() => act("restart")} disabled={busy || status === "disabled"}>
            <RotateCw className="size-3.5" /> {t("settings.whatsapp.restart")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 bg-card text-danger-fg"
            onClick={() => setConfirmLogout(true)}
            disabled={busy || status === "disabled"}
          >
            <LogOut className="size-3.5 rtl-flip" /> {t("settings.whatsapp.logout")}
          </Button>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Panel title={t("settings.whatsapp.qrTitle")} bodyClassName="p-5">
          <div className="flex flex-col items-center gap-5 2xl:flex-row 2xl:items-start">
            {/* QR stays on white in dark mode so phones can scan it. */}
            <div className="flex aspect-square w-full max-w-[260px] shrink-0 items-center justify-center rounded-xl border-4 border-white bg-white p-2 shadow-sm ring-1 ring-border">
              {status === "qr" && data?.qrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={data.qrDataUrl} alt="WhatsApp QR" className="size-full [image-rendering:pixelated]" />
              ) : status === "connected" ? (
                <div className="space-y-2 p-4 text-center text-neutral-800">
                  <CheckCircle2 className="mx-auto size-12 text-[oklch(0.6_0.16_152)]" />
                  <p className="text-sm font-semibold">{t("settings.whatsapp.linked")}</p>
                  <p className="text-xs text-neutral-500">{t("settings.whatsapp.linkedHint")}</p>
                </div>
              ) : (
                <div className="space-y-2 p-4 text-center text-neutral-500">
                  <QrCode className="mx-auto size-10 opacity-50" />
                  <p className="text-xs">
                    {status === "disabled" ? t("settings.whatsapp.qrDisabled") : t("settings.whatsapp.qrWaiting")}
                  </p>
                </div>
              )}
            </div>
            <dl className="grid h-fit w-full min-w-0 flex-1 grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-2.5 text-[13px] [&>dt]:whitespace-nowrap">
              <dt className="text-muted-foreground">{t("settings.whatsapp.number")}</dt>
              <dd className="font-mono">
                <span dir="ltr">{phone ? formatPhone(phone) : "—"}</span>
              </dd>
              <dt className="text-muted-foreground">{t("settings.whatsapp.profileName")}</dt>
              <dd>{data?.me?.name ?? "—"}</dd>
              <dt className="text-muted-foreground">{t("settings.whatsapp.lastUpdate")}</dt>
              <dd className="tabular">{fmt.dateTime(data?.updatedAt)}</dd>
              {data?.lastError && (
                <>
                  <dt className="text-muted-foreground">{t("settings.whatsapp.lastError")}</dt>
                  <dd className="min-w-0 break-all rounded-md bg-danger/10 px-2 py-1 font-mono text-xs text-danger-fg" dir="ltr">
                    {data.lastError}
                  </dd>
                </>
              )}
            </dl>
          </div>
        </Panel>

        <Panel title={t("settings.whatsapp.stepsTitle")} bodyClassName="p-5">
          <ol className="space-y-3">
            {(["s1", "s2", "s3", "s4"] as const).map((k, i) => (
              <li key={k} className="flex gap-3 text-[13px] leading-relaxed">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/12 text-xs font-semibold text-primary">
                  {i + 1}
                </span>
                <span className="pt-0.5">{t(`settings.whatsapp.steps.${k}`)}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">{t("settings.whatsapp.note")}</p>
        </Panel>
      </div>

      <AlertDialog open={confirmLogout} onOpenChange={setConfirmLogout}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("settings.whatsapp.confirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("settings.whatsapp.confirmBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.actions.cancel")}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => act("logout")} disabled={busy}>
              {t("settings.whatsapp.confirmAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
