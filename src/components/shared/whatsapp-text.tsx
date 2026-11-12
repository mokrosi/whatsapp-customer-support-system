import { Fragment, type ReactNode } from "react";

/**
 * Renders WhatsApp inline formatting the way the phone shows it:
 * *bold*, _italic_, ~strike~ and ```mono```. Everything else is plain text.
 */
const TOKEN = /(\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~|```[^`]+```)/g;

export function WhatsAppText({ text }: { text: string }) {
  const parts = text.split(TOKEN);
  const out: ReactNode[] = parts.map((p, i) => {
    if (p.length > 2 && p.startsWith("*") && p.endsWith("*")) return <strong key={i}>{p.slice(1, -1)}</strong>;
    if (p.length > 2 && p.startsWith("_") && p.endsWith("_")) return <em key={i}>{p.slice(1, -1)}</em>;
    if (p.length > 2 && p.startsWith("~") && p.endsWith("~")) return <s key={i}>{p.slice(1, -1)}</s>;
    if (p.length > 6 && p.startsWith("```") && p.endsWith("```"))
      return (
        <code key={i} className="font-mono text-[0.95em]">
          {p.slice(3, -3)}
        </code>
      );
    return <Fragment key={i}>{p}</Fragment>;
  });
  return <>{out}</>;
}
