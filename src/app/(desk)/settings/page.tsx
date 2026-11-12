import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsWorkspace } from "@/components/settings/settings-workspace";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("settings.page.title") };
}

export default function SettingsPage() {
  return (
    <Suspense>
      <SettingsWorkspace />
    </Suspense>
  );
}
