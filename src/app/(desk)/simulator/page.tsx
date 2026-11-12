import type { Metadata } from "next";
import { SimulatorWorkspace } from "@/components/simulator/simulator-workspace";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("simulator.title") };
}

export default function SimulatorPage() {
  return <SimulatorWorkspace />;
}
