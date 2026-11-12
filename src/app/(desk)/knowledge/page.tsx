import type { Metadata } from "next";
import { KnowledgeBaseManager } from "@/components/knowledge/knowledge-base-manager";

export const metadata: Metadata = { title: "Knowledge Base" };

export default function KnowledgePage() {
  return <KnowledgeBaseManager />;
}
