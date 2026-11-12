import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { currentUser } from "@/server/lib/http";

/** Every back-office page requires a signed-in staff member. */
export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  return <AppShell user={user}>{children}</AppShell>;
}
