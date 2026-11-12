"use client";

import { UserPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SimpleSelect } from "@/components/shared/simple-select";
import { api } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DepartmentDTO } from "@/types/api";
import { ROLES, type Role } from "@/types/domain";

const EMPTY = { name: "", email: "", title: "", role: "agent" as Role, maxChats: 4, departmentIds: [] as number[], password: "" };

export function AddStaffDialog({ departments, defaultMaxChats }: { departments: DepartmentDTO[]; defaultMaxChats: number }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ ...EMPTY, maxChats: defaultMaxChats });
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function submit() {
    setBusy(true);
    try {
      await api.post("/api/staff", { ...form, title: form.title || null });
      toast.success(`${form.name} added`);
      setForm({ ...EMPTY, maxChats: defaultMaxChats });
      setOpen(false);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button size="xs" variant="outline" className="gap-1" onClick={() => setOpen(true)}>
        <UserPlus className="size-3" /> Add staff
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add staff member</DialogTitle>
            <DialogDescription>They sign in with this email and password.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="ns-name">Full name</Label>
              <Input id="ns-name" value={form.name} onChange={(e) => set("name", e.target.value)} />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="ns-email">Email</Label>
              <Input id="ns-email" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ns-title">Job title</Label>
              <Input id="ns-title" value={form.title} onChange={(e) => set("title", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <SimpleSelect
                value={form.role}
                onChange={(v) => set("role", v as Role)}
                options={ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))}
                className="w-full"
                size="default"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ns-max">Max chats</Label>
              <Input
                id="ns-max"
                type="number"
                min={1}
                max={20}
                value={form.maxChats}
                onChange={(e) => set("maxChats", Number(e.target.value))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ns-pw">Password</Label>
              <Input id="ns-pw" type="password" value={form.password} onChange={(e) => set("password", e.target.value)} placeholder="min 8 chars" />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label>Departments</Label>
              <div className="flex flex-wrap gap-1">
                {departments.map((d) => {
                  const on = form.departmentIds.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        set("departmentIds", on ? form.departmentIds.filter((x) => x !== d.id) : [...form.departmentIds, d.id])
                      }
                      className={cn(
                        "rounded-[2px] border px-2 py-1 text-xs",
                        on ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:border-foreground/50",
                      )}
                    >
                      {d.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submit} disabled={busy || !form.name || !form.email || form.password.length < 8}>
              Add staff
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
