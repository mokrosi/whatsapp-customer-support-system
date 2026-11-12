import type { Metadata } from "next";
import { ManagerDashboard } from "@/components/dashboard/manager-dashboard";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return <ManagerDashboard />;
}
