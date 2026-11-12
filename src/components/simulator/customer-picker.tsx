"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldLabel, Monogram } from "@/components/shared/field-label";
import { formatPhone, initials } from "@/lib/format";
import { cn } from "@/lib/utils";

export type SimCustomer = { id?: number; phone: string; name: string | null };

/** Left column: seeded test customers plus a free-form "new number" entry. */
export function CustomerPicker({
  customers,
  selected,
  onSelect,
}: {
  customers: SimCustomer[];
  selected: SimCustomer | null;
  onSelect: (c: SimCustomer) => void;
}) {
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const digits = phone.replace(/\D/g, "");

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b p-3">
        <FieldLabel className="mb-2">New customer number</FieldLabel>
        <form
          className="space-y-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (digits.length < 8) return;
            onSelect({ phone: digits, name: name.trim() || null });
            setPhone("");
            setName("");
          }}
        >
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="968 9123 4567" className="h-7 font-mono text-xs" inputMode="tel" />
          <div className="flex gap-1.5">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name (optional)" className="h-7 text-xs" />
            <Button type="submit" size="sm" variant="outline" disabled={digits.length < 8} className="gap-1">
              <Plus className="size-3.5" /> Use
            </Button>
          </div>
        </form>
      </div>
      <div className="px-3 pb-1 pt-3">
        <FieldLabel>Test customers</FieldLabel>
      </div>
      <ul className="min-h-0 flex-1 divide-y overflow-y-auto scrollbar-thin">
        {customers.map((c) => {
          const active = selected?.phone === c.phone;
          return (
            <li key={c.phone}>
              <button
                onClick={() => onSelect(c)}
                className={cn("relative flex w-full items-center gap-2 px-3 py-2 text-left", active ? "bg-accent" : "hover:bg-muted/70")}
              >
                {active && <span className="absolute inset-y-0 left-0 w-0.5 bg-foreground" />}
                <Monogram text={initials(c.name)} />
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium">{c.name ?? "Unnamed"}</span>
                  <span className="block font-mono text-[11px] text-muted-foreground">{formatPhone(c.phone)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="border-t p-3 text-[11px] text-muted-foreground">
        Simulated numbers never reach real WhatsApp. Seeded orders: +968 9000 0001 – 0005.
      </p>
    </div>
  );
}
