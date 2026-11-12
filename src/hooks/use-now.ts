"use client";

import { useEffect, useState } from "react";

/** Re-renders every `intervalMs` so timers and "time ago" labels stay live. */
export function useNow(intervalMs = 15_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
