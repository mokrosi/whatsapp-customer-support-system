/** The mock order system stores free-text statuses; map them to a colour tone. */
export function orderStatusTone(status: string) {
  const s = status.toLowerCase();
  if (/cancel|refund|fail|return/.test(s)) return "bg-danger/10 text-danger-fg ring-danger/25";
  if (/deliver(ed)?$|out for delivery|delivered|complete/.test(s)) return "bg-open/12 text-open-fg ring-open/25";
  if (/ship|transit|dispatch/.test(s)) return "bg-hold/12 text-hold-fg ring-hold/25";
  if (/process|delay|pending|await|prepar/.test(s)) return "bg-queued/15 text-queued-fg ring-queued/30";
  return "bg-muted text-muted-foreground ring-border";
}

/** Dot + text colours for showing an order status as "● Shipped". */
export function orderStatusDot(status: string) {
  const s = status.toLowerCase();
  if (/cancel|refund|fail|return/.test(s)) return { dot: "bg-danger", text: "text-danger-fg" };
  if (/deliver(ed)?$|out for delivery|delivered|complete/.test(s)) return { dot: "bg-open", text: "text-open-fg" };
  if (/ship|transit|dispatch/.test(s)) return { dot: "bg-hold", text: "text-hold-fg" };
  if (/process|delay|pending|await|prepar/.test(s)) return { dot: "bg-queued", text: "text-queued-fg" };
  return { dot: "bg-closed", text: "text-muted-foreground" };
}
