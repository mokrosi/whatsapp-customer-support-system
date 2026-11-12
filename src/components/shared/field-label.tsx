import { cn } from "@/lib/utils";

/** Small uppercase label used for field captions in dense panels. */
export function FieldLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("text-[10px] font-semibold uppercase tracking-wider text-muted-foreground", className)}>
      {children}
    </div>
  );
}

/** Square monogram used instead of avatars/illustrations. */
export function Monogram({ text, className }: { text: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex size-7 shrink-0 items-center justify-center rounded-sm border bg-muted font-mono text-[11px] font-semibold",
        className,
      )}
    >
      {text}
    </span>
  );
}
