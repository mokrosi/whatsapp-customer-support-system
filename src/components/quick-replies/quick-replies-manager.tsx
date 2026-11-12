"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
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
import { EmptyState, PageHeader, Panel } from "@/components/shared/page-header";
import { useSession } from "@/hooks/use-session";
import { api, fetcher } from "@/lib/api";
import { dateTime } from "@/lib/format";
import type { QuickReplyDTO } from "@/types/api";
import { QuickReplyDialog } from "./quick-reply-dialog";

function ReplyTable({
  rows,
  canEdit,
  onEdit,
  onDelete,
}: {
  rows: QuickReplyDTO[];
  canEdit: boolean;
  onEdit: (r: QuickReplyDTO) => void;
  onDelete: (r: QuickReplyDTO) => void;
}) {
  if (!rows.length) return <EmptyState title="Nothing here yet" />;
  return (
    <table className="w-full text-left text-[13px]">
      <thead className="border-b text-[10px] uppercase tracking-wider text-muted-foreground">
        <tr>
          <th className="w-40 px-3 py-2 font-semibold">Shortcut</th>
          <th className="w-56 px-3 py-2 font-semibold">Title</th>
          <th className="px-3 py-2 font-semibold">Message</th>
          <th className="w-32 px-3 py-2 font-semibold">Updated</th>
          {canEdit && <th className="w-20 px-3 py-2" />}
        </tr>
      </thead>
      <tbody className="divide-y">
        {rows.map((r) => (
          <tr key={r.id} className="align-top hover:bg-muted/50">
            <td className="px-3 py-2 font-mono text-xs font-semibold">/{r.shortcut}</td>
            <td className="px-3 py-2">{r.title}</td>
            <td className="px-3 py-2">
              <p dir="auto" className="line-clamp-2 whitespace-pre-wrap text-xs text-muted-foreground">
                {r.body}
              </p>
            </td>
            <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground">{dateTime(r.updatedAt)}</td>
            {canEdit && (
              <td className="px-3 py-1.5">
                <div className="flex justify-end gap-1">
                  <Button variant="ghost" size="icon-sm" aria-label={`Edit ${r.shortcut}`} onClick={() => onEdit(r)}>
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label={`Delete ${r.shortcut}`} onClick={() => onDelete(r)}>
                    <Trash2 />
                  </Button>
                </div>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Page 4 — saved answers for the "/" menu and 24h re-engagement templates. */
export function QuickRepliesManager() {
  const { isManager } = useSession();
  const { data, mutate } = useSWR<QuickReplyDTO[]>("/api/quick-replies", fetcher);
  const [dialog, setDialog] = useState<{ open: boolean; editing: QuickReplyDTO | null; kind: QuickReplyDTO["kind"] }>({
    open: false,
    editing: null,
    kind: "quick_reply",
  });
  const [deleting, setDeleting] = useState<QuickReplyDTO | null>(null);

  const quick = data?.filter((r) => r.kind === "quick_reply") ?? [];
  const templates = data?.filter((r) => r.kind === "template") ?? [];

  async function confirmDelete() {
    if (!deleting) return;
    try {
      await api.del(`/api/quick-replies/${deleting.id}`);
      toast.success(`Deleted /${deleting.shortcut}`);
      void mutate();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setDeleting(null);
    }
  }

  const add = (kind: QuickReplyDTO["kind"]) => setDialog({ open: true, editing: null, kind });
  const edit = (r: QuickReplyDTO) => setDialog({ open: true, editing: r, kind: r.kind });

  return (
    <div>
      <PageHeader
        title="Quick Replies & Templates"
        description={
          isManager
            ? "Type / in the chat box to insert a quick reply. Templates re-open conversations after the 24h window."
            : "Read-only — ask a supervisor to add or change replies."
        }
        actions={
          isManager && (
            <Button size="sm" className="gap-1.5" onClick={() => add("quick_reply")}>
              <Plus className="size-3.5" /> New quick reply
            </Button>
          )
        }
      />
      <div className="space-y-4 p-5">
        <Panel title={`Quick replies (${quick.length})`}>
          <ReplyTable rows={quick} canEdit={isManager} onEdit={edit} onDelete={setDeleting} />
        </Panel>
        <Panel
          title={`24h re-engagement templates (${templates.length})`}
          actions={
            isManager && (
              <Button variant="outline" size="xs" className="gap-1" onClick={() => add("template")}>
                <Plus className="size-3" /> Template
              </Button>
            )
          }
        >
          <ReplyTable rows={templates} canEdit={isManager} onEdit={edit} onDelete={setDeleting} />
        </Panel>
      </div>

      <QuickReplyDialog
        key={`${dialog.editing?.id ?? "new"}-${dialog.kind}-${dialog.open}`}
        open={dialog.open}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
        editing={dialog.editing}
        defaultKind={dialog.kind}
        onSaved={() => void mutate()}
      />
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete /{deleting?.shortcut}?</AlertDialogTitle>
            <AlertDialogDescription>This removes it for every staff member.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
