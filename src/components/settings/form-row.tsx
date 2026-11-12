import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";

/** Label on the left, control on the right, optional hint underneath. */
export function FormRow({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5 border-b px-4 py-3 last:border-b-0 md:grid-cols-[200px_minmax(0,1fr)] md:gap-4">
      <div className="pt-1.5">
        <Label htmlFor={htmlFor} className="text-xs font-semibold">
          {label}
        </Label>
      </div>
      <div className="min-w-0 space-y-1">
        {children}
        {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
      </div>
    </div>
  );
}

/** Footer strip with the save action for a settings panel. */
export function SaveBar({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t bg-muted/60 px-4 py-2">
      <span className="text-[11px] text-muted-foreground">{note}</span>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}
