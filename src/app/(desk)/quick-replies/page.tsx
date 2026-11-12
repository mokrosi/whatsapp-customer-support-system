import type { Metadata } from "next";
import { QuickRepliesManager } from "@/components/quick-replies/quick-replies-manager";

export const metadata: Metadata = { title: "Quick Replies" };

export default function QuickRepliesPage() {
  return <QuickRepliesManager />;
}
