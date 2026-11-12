import { cn } from "@/lib/utils";

/** One block per chat slot: filled = in use, hatched = over capacity. */
export function CapacityBar({ used, max }: { used: number; max: number }) {
  const slots = Math.max(max, used);
  return (
    <div className="flex items-center gap-2">
      <div className="flex gap-0.5" aria-label={`${used} of ${max} chats`}>
        {Array.from({ length: slots }, (_, i) => (
          <span
            key={i}
            className={cn(
              "h-3 w-2.5 rounded-[1px] border border-foreground/70",
              i < Math.min(used, max) && "bg-foreground",
              i >= max && "bg-hatch",
            )}
          />
        ))}
      </div>
      <span className={cn("tabular font-mono text-xs", used >= max && "font-semibold")}>
        {used} / {max}
      </span>
    </div>
  );
}
