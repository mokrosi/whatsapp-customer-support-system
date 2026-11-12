"use client";

import { Mic, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";

function fmtTime(s: number) {
  if (!Number.isFinite(s)) return "0:00";
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

/**
 * Voice-note player for WhatsApp audio (ogg/opus, webm, mp4).
 * `tone` matches the surrounding bubble: "default" on light surfaces, "inverse" on primary bubbles.
 */
export function AudioPlayer({ src, tone = "default" }: { src: string; tone?: "default" | "inverse" }) {
  const { t } = useI18n();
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
  const inverse = tone === "inverse";

  return (
    <div className="flex w-64 max-w-full items-center gap-2.5 py-1" dir="ltr">
      <audio ref={ref} src={src} preload="metadata" />
      <button
        type="button"
        onClick={toggle}
        disabled={error}
        aria-label={playing ? t("inbox.bubble.pause") : t("inbox.bubble.play")}
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full transition-opacity disabled:opacity-40",
          inverse ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground",
        )}
      >
        {playing ? <Pause className="size-4" /> : <Play className="size-4 translate-x-px" />}
      </button>
      <div className="min-w-0 flex-1 space-y-1">
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={time}
          onChange={(e) => {
            if (ref.current) ref.current.currentTime = Number(e.target.value);
          }}
          aria-label={t("inbox.bubble.seek")}
          className={cn(
            "block h-1.5 w-full cursor-pointer appearance-none rounded-full",
            inverse ? "accent-primary-foreground" : "accent-primary",
          )}
          style={{
            background: `linear-gradient(90deg, currentColor ${pct}%, color-mix(in oklch, currentColor 22%, transparent) ${pct}%)`,
            color: inverse ? "var(--primary-foreground)" : "var(--primary)",
          }}
        />
        <div className="flex items-center justify-between text-[10px] opacity-75">
          <span className="inline-flex items-center gap-1">
            <Mic className="size-3" />
            {t("inbox.bubble.voiceNote")}
          </span>
          <span className="tabular font-mono">{error ? t("inbox.bubble.unplayable") : `${fmtTime(time)} / ${fmtTime(duration)}`}</span>
        </div>
      </div>
    </div>
  );
}
