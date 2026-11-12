"use client";

import { Smartphone, UserRound } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { useI18n } from "@/i18n/provider";
import { fetcher } from "@/lib/api";
import { CustomerPicker, type SimCustomer } from "./customer-picker";
import { PhoneChat } from "./phone-chat";

/** Test the full WhatsApp flow as a customer, without a real phone. */
export function SimulatorWorkspace() {
  const { t } = useI18n();
  const { data: seeded, mutate } = useSWR<SimCustomer[]>("/api/simulator/customers", fetcher);
  const [selected, setSelected] = useState<SimCustomer | null>(null);
  const [extra, setExtra] = useState<SimCustomer[]>([]);

  const customers = [...extra.filter((e) => !seeded?.some((s) => s.phone === e.phone)), ...(seeded ?? [])];
  const current = selected ?? customers[0] ?? null;

  function select(c: SimCustomer) {
    if (!customers.some((x) => x.phone === c.phone)) setExtra((x) => [c, ...x]);
    setSelected(c);
    void mutate();
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader icon={Smartphone} title={t("simulator.title")} description={t("simulator.description")} />
      <div className="grid min-h-0 flex-1 grid-cols-[300px_minmax(0,1fr)]">
        <aside className="min-h-0 border-e">
          <CustomerPicker customers={customers} selected={current} onSelect={select} />
        </aside>
        <section className="min-h-0">
          {current ? (
            <PhoneChat key={current.phone} customer={current} />
          ) : (
            <div className="flex h-full items-center justify-center">
              <EmptyState icon={UserRound} title={t("simulator.pickTitle")} hint={t("simulator.pickHint")} />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
