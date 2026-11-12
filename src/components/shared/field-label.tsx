import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Small caption used for field labels in dense panels. */
export function FieldLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("text-[11px] font-medium text-muted-foreground", className)}>{children}</div>;
}

const HUES = [192, 293, 152, 245, 28, 72, 330, 210];

function hueFor(seed: string) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return HUES[h % HUES.length];
}

/**
 * Coloured initials avatar. The hue is derived from the name so the same
 * person/customer always gets the same colour.
 */
export function Avatar({
  name,
  seed,
  className,
}: {
  name: string | null | undefined;
  seed?: string;
  className?: string;
}) {
  const hue = hueFor(seed ?? name ?? "?");
  return (
    <span
      style={{ "--h": hue } as React.CSSProperties}
      className={cn(
        "inline-flex size-7 shrink-0 select-none items-center justify-center rounded-full text-[10px] font-semibold",
        "bg-[oklch(0.93_0.045_var(--h))] text-[oklch(0.42_0.1_var(--h))]",
        "dark:bg-[oklch(0.34_0.06_var(--h))] dark:text-[oklch(0.88_0.07_var(--h))]",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
