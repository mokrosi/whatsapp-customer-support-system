import type { Metadata } from "next";
import { CustomersDirectory } from "@/components/customers/customers-directory";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("customers.title") };
}

export default function CustomersPage() {
  return <CustomersDirectory />;
}
