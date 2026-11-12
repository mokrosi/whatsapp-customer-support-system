import type { Metadata } from "next";
import { SimulatorWorkspace } from "@/components/simulator/simulator-workspace";

export const metadata: Metadata = { title: "Simulator" };

export default function SimulatorPage() {
  return <SimulatorWorkspace />;
}
