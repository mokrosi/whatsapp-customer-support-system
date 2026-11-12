"use client";

import { Info, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/shared/field-label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n/provider";
import { formatPhone } from "@/lib/format";
import { cn } from "@/lib/utils";

export type SimCustomer = { id?: number; phone: string; name: string | null };

/** Start column: search test customers or start a chat from a new number. */
export function CustomerPicker({
  customers,
  selected,
  onSelect,
}: {
  customers: SimCustomer[];
  selected: SimCustomer | null;
  onSelect: (c: SimCustomer) => void;
}) {
  const { t } = useI18n();
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const digits = phone.replace(/\D/g, "");

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) => (c.name ?? "").toLowerCase().includes(q) || c.phone.includes(q.replace(/\D/g, "") || "\u0000"));
  }, [customers, query]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-card">
      <form
        className="space-y-2 border-b p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (digits.length < 8) return;
          onSelect({ phone: digits, name: name.trim() || null });
          setPhone("");
          setName("");
        }}
      >
        <div className="text-xs font-semibold">{t("simulator.newNumber")}</div>
        <Input
          dir="ltr"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder={t("simulator.phonePlaceholder")}
          className="h-9 font-mono text-[13px]"
          inputMode="tel"
        />
        <div className="flex gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("simulator.namePlaceholder")} className="h-9 text-[13px]" />
          <Button type="submit" disabled={digits.length < 8} className="h-9 gap-1">
            <Plus className="size-4" /> {t("simulator.use")}
          </Button>
        </div>
      </form>

      <div className="space-y-2 px-4 pt-4">
        <div className="text-xs font-semibold">{t("simulator.testCustomers")}</div>
        <div className="relative">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("simulator.search")} className="h-8 rounded-full ps-8 text-xs" />
        </div>
      </div>
      <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2 scrollbar-thin">
        {list.map((c) => {
          const active = selected?.phone === c.phone;
          return (
            <li key={c.phone}>
              <button
                onClick={() => onSelect(c)}
                className={cn(
                  "relative flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-start transition-colors",
                  active ? "bg-accent" : "hover:bg-muted/70",
                )}
              >
                {active && <span className="absolute inset-y-2 start-0 w-1 rounded-full bg-primary" />}
                <Avatar name={c.name ?? c.phone} seed={c.phone} className="size-9" />
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium">{c.name ?? t("simulator.unnamed")}</span>
                  <span className="block font-mono text-[11px] text-muted-foreground" dir="ltr">
                    {formatPhone(c.phone)}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="flex gap-2 border-t p-4 text-[11px] leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        {t("simulator.footnote")}
      </p>
    </div>
  );
}
