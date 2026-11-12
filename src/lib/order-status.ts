/** The mock order system stores free-text statuses; map them to a colour tone. */
export function orderStatusTone(status: string) {
  const s = status.toLowerCase();
  if (/cancel|refund|fail|return/.test(s)) return "bg-danger/10 text-danger-fg ring-danger/25";
  if (/deliver(ed)?$|out for delivery|delivered|complete/.test(s)) return "bg-open/12 text-open-fg ring-open/25";
  if (/ship|transit|dispatch/.test(s)) return "bg-hold/12 text-hold-fg ring-hold/25";
  if (/process|delay|pending|await|prepar/.test(s)) return "bg-queued/15 text-queued-fg ring-queued/30";
  return "bg-muted text-muted-foreground ring-border";
}

