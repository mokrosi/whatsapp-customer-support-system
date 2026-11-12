import type { Metadata } from "next";
import { StaffDetail } from "@/components/settings/staff-detail/staff-detail";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("settings.staff.teamTitle") };
}

/** Admin: edit one staff member (profile, role, departments, password, account). */
export default async function StaffDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <StaffDetail id={Number(id)} />;
}
