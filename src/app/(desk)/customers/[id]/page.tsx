import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CustomerProfile } from "@/components/customers/customer-profile";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("customers.title") };
}

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  return <CustomerProfile id={id} />;
}
