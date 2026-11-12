"use client";

import { useState } from "react";
import useSWR from "swr";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { fetcher } from "@/lib/api";
import { CustomerPicker, type SimCustomer } from "./customer-picker";
import { PhoneChat } from "./phone-chat";

/** Test the full WhatsApp flow as a customer, without a real phone. */
export function SimulatorWorkspace() {
  const { data: seeded, mutate } = useSWR<SimCustomer[]>("/api/simulator/customers", fetcher);
  const [selected, setSelected] = useState<SimCustomer | null>(null);
  const [extra, setExtra] = useState<SimCustomer[]>([]);

  const customers = [...(seeded ?? []), ...extra.filter((e) => !seeded?.some((s) => s.phone === e.phone))];
  const current = selected ?? customers[0] ?? null;

  function select(c: SimCustomer) {
    if (!customers.some((x) => x.phone === c.phone)) setExtra((x) => [c, ...x]);
    setSelected(c);
    void mutate();
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        title="Customer simulator"
        description="Chat as a WhatsApp customer. Messages go through the same pipeline as real ones: dedupe, AI, escalation, routing."
      />
      <div className="grid min-h-0 flex-1 grid-cols-[280px_minmax(0,1fr)]">
        <aside className="min-h-0 border-r">
          <CustomerPicker customers={customers} selected={current} onSelect={select} />
        </aside>
        <section className="min-h-0">
          {current ? (
            <PhoneChat key={current.phone} customer={current} />
          ) : (
            <div className="flex h-full items-center justify-center">
              <EmptyState title="Pick a customer" hint="Choose a test customer or enter a new number." />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
