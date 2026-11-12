"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

function fmt(s: number) {
  if (!Number.isFinite(s)) return "0:00";
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

/** Minimal monochrome voice-note player for WhatsApp audio (ogg/opus, webm, mp4). */
export function AudioPlayer({ src, inverted }: { src: string; inverted?: boolean }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState(false);

  useEffect(() => {
    const a = ref.current;
    if (!a) return;
    const onTime = () => setTime(a.currentTime);
    const onMeta = () => setDuration(a.duration);
    const onEnd = () => setPlaying(false);
    const onErr = () => setError(true);
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("loadedmetadata", onMeta);
    a.addEventListener("durationchange", onMeta);
    a.addEventListener("ended", onEnd);
    a.addEventListener("error", onErr);
    return () => {
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("loadedmetadata", onMeta);
      a.removeEventListener("durationchange", onMeta);
      a.removeEventListener("ended", onEnd);
      a.removeEventListener("error", onErr);
    };
  }, []);

  function toggle() {
    const a = ref.current;
    if (!a) return;
    if (playing) a.pause();
    else void a.play().catch(() => setError(true));
    setPlaying(!playing);
  }

  const pct = duration > 0 ? (time / duration) * 100 : 0;

  return (
    <div className="flex w-64 max-w-full items-center gap-2 py-1">
      <audio ref={ref} src={src} preload="metadata" />
      <button
        type="button"
        onClick={toggle}
        disabled={error}
        aria-label={playing ? "Pause voice note" : "Play voice note"}
        className={cn(
          "flex size-7 shrink-0 items-center justify-center rounded-full border disabled:opacity-40",
          inverted ? "border-background" : "border-foreground",
        )}
      >
        {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5 translate-x-px" />}
      </button>
      <input
        type="range"
        min={0}
        max={duration || 0}
        step={0.1}
        value={time}
        onChange={(e) => {
          if (ref.current) ref.current.currentTime = Number(e.target.value);
        }}
        aria-label="Seek"
        className={cn("h-1 flex-1 cursor-pointer appearance-none rounded-full", inverted ? "accent-background" : "accent-foreground")}
        style={{
          background: `linear-gradient(90deg, currentColor ${pct}%, color-mix(in oklch, currentColor 25%, transparent) ${pct}%)`,
        }}
      />
      <span className="tabular w-16 shrink-0 text-right font-mono text-[10px] opacity-70">
        {error ? "unplayable" : `${fmt(time)} / ${fmt(duration)}`}
      </span>
    </div>
  );
}
