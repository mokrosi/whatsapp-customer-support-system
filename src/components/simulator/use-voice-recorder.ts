"use client";

import { useRef, useState } from "react";

/** Records a microphone clip with MediaRecorder and returns it as a File. */
export function useVoiceRecorder() {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const resolveRef = useRef<((f: File | null) => void) | null>(null);

  async function start() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "";
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    chunks.current = [];
    rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const type = (rec.mimeType || "audio/webm").split(";")[0];
      const blob = new Blob(chunks.current, { type });
      resolveRef.current?.(blob.size ? new File([blob], `voice-note.${type.split("/")[1]}`, { type }) : null);
      resolveRef.current = null;
    };
    rec.start();
    recorder.current = rec;
    setSeconds(0);
    setRecording(true);
    timer.current = setInterval(() => setSeconds((s) => s + 1), 1000);
  }

  /** Stops recording; resolves with the clip (or null when `discard`). */
  function stop(discard = false): Promise<File | null> {
    if (timer.current) clearInterval(timer.current);
    setRecording(false);
    const rec = recorder.current;
    recorder.current = null;
    if (!rec || rec.state === "inactive") return Promise.resolve(null);
    return new Promise((resolve) => {
      resolveRef.current = discard ? () => resolve(null) : resolve;
      rec.stop();
    });
  }

  return { recording, seconds, start, stop };
}
