"use client";

import { LogOut, RotateCw } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
import { FieldLabel } from "@/components/shared/field-label";
import { Panel } from "@/components/shared/page-header";
import { useSocketEvent } from "@/hooks/use-socket";
import { api, fetcher } from "@/lib/api";
import { dateTime, formatPhone } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { WhatsAppState } from "@/types/api";

const STATUS_TEXT: Record<WhatsAppState["status"], { label: string; hint: string }> = {
  connected: { label: "Connected", hint: "Incoming WhatsApp messages are flowing into the desk." },
  connecting: { label: "Connecting", hint: "Opening a session with WhatsApp…" },
  qr: { label: "Waiting for QR scan", hint: "Scan the code below with the support phone." },
  disconnected: { label: "Disconnected", hint: "The connection dropped. It retries automatically." },
  disabled: { label: "Service off", hint: "The WhatsApp service is not running in this process." },
};

/** Page 5 — WhatsApp pairing box: live status, QR code, restart / re-pair. */
export function WhatsAppSection() {
  const { data, mutate } = useSWR<WhatsAppState>("/api/whatsapp", fetcher);
  useSocketEvent("wa:state", (s) => void mutate(s, { revalidate: false }));
  const [busy, setBusy] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  async function act(action: "restart" | "logout") {
    setBusy(true);
    try {
      const state = await api.post<WhatsAppState>("/api/whatsapp", { action });
      await mutate(state, { revalidate: false });
      toast.success(action === "logout" ? "Logged out — scan the new QR to re-pair" : "Connection restarted");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
      setConfirmLogout(false);
    }
  }

  const status = data?.status ?? "connecting";
  const connected = status === "connected";

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Panel
        title="WhatsApp connection"
        actions={
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider">
            <span className={cn("size-2 rounded-full border border-foreground", connected ? "bg-foreground" : "bg-transparent")} />
            {STATUS_TEXT[status].label}
          </span>
        }
      >
        <div className="grid gap-4 p-4 md:grid-cols-[300px_minmax(0,1fr)]">
          <div className="flex aspect-square w-full max-w-[300px] items-center justify-center rounded-sm border bg-background">
            {status === "qr" && data?.qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={data.qrDataUrl} alt="WhatsApp pairing QR code" className="size-full p-2 [image-rendering:pixelated]" />
            ) : connected ? (
              <div className="space-y-1 p-4 text-center">
                <div className="mx-auto flex size-12 items-center justify-center rounded-sm bg-foreground font-mono text-sm font-bold text-background">
                  OK
                </div>
                <p className="text-sm font-semibold">Linked</p>
                <p className="text-xs text-muted-foreground">No QR needed while the session is active.</p>
              </div>
            ) : (
              <div className="bg-dashed-stripes flex size-full items-center justify-center p-6 text-center text-xs text-muted-foreground">
                {status === "disabled" ? "WhatsApp service disabled" : "Waiting for QR code…"}
              </div>
            )}
          </div>

          <div className="space-y-3 text-[13px]">
            <p className="text-muted-foreground">{STATUS_TEXT[status].hint}</p>
            <div className="grid grid-cols-[110px_1fr] gap-y-1.5">
              <FieldLabel className="pt-0.5">Number</FieldLabel>
              <span className="font-mono text-xs">{data?.me ? formatPhone(data.me.id.split("@")[0].split(":")[0]) : "—"}</span>
              <FieldLabel className="pt-0.5">Profile name</FieldLabel>
              <span>{data?.me?.name ?? "—"}</span>
              <FieldLabel className="pt-0.5">Last update</FieldLabel>
              <span className="font-mono text-xs">{dateTime(data?.updatedAt)}</span>
              {data?.lastError && (
                <>
                  <FieldLabel className="pt-0.5">Last error</FieldLabel>
                  <span className="break-words font-mono text-xs">{data.lastError}</span>
                </>
              )}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => act("restart")} disabled={busy || status === "disabled"}>
                <RotateCw className="size-3.5" /> Restart connection
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => setConfirmLogout(true)}
                disabled={busy || status === "disabled"}
              >
                <LogOut className="size-3.5" /> Log out &amp; re-pair
              </Button>
            </div>
          </div>
        </div>
      </Panel>

      <Panel title="How pairing works">
        <ol className="list-decimal space-y-2 py-3 pl-8 pr-4 text-xs leading-relaxed text-muted-foreground">
          <li>The QR code is generated live by the Baileys library running inside the desk server.</li>
          <li>
            On the support phone open WhatsApp → <strong className="text-foreground">Settings → Linked devices → Link a device</strong> and
            scan the code.
          </li>
          <li>The session is stored on the server, so restarts reconnect without a new scan.</li>
          <li>Use “Log out &amp; re-pair” to unlink this server and switch to a different number.</li>
          <li>While disconnected, replies to real customers are saved but marked as failed.</li>
        </ol>
      </Panel>

      <AlertDialog open={confirmLogout} onOpenChange={setConfirmLogout}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Unlink WhatsApp?</AlertDialogTitle>
            <AlertDialogDescription>
              The server logs out of the linked number. Incoming messages stop until someone scans a new QR code.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => act("logout")} disabled={busy}>
              Log out
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
