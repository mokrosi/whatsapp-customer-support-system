import type { Metadata } from "next";
import { Suspense } from "react";
import { TicketsArchive } from "@/components/tickets/tickets-archive";

export const metadata: Metadata = { title: "Tickets" };

export default function TicketsPage() {
  return (
    <Suspense>
      <TicketsArchive />
    </Suspense>
  );
}
