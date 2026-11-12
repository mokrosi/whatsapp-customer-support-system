import type { Metadata } from "next";
import { Suspense } from "react";
import { TicketsArchive } from "@/components/tickets/tickets-archive";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("tickets.title") };
}

export default function TicketsPage() {
  return (
    <Suspense>
      <TicketsArchive />
    </Suspense>
  );
}
