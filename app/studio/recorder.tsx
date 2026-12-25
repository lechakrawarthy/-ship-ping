"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { clips, decode } from "../../lib/audio";
export default function Recorder({
  live,
  append,
  lock,
}: {
  live: boolean;
  append: (s: string) => void;
  lock: (b: boolean) => void;
}) {
  const [url, setUrl] = useState("");
  const [remaining, setRemaining] = useState<Blob[]>([]);
  const [seconds, time] = useState(0);
  const [phase, set] = useState("");
  const [message, say] = useState("");
  const cleanup = useRef(() => {});
  useEffect(() => () => cleanup.current(), []);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  async function record() {
    set("Starting");
    lock(true);
    say("");
    let stream: MediaStream | undefined;
    let cancelled = false;
    cleanup.current = () => {
      cancelled = true;
    };
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const close = () => stream?.getTracks().forEach((t) => t.stop());
      if (cancelled) {
        close();
        return;
      }
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.start();
      setUrl("");
      setRemaining([]);
      time(0);
      set("Recording");
      const timer = setInterval(() => time((t) => t + 1), 1000);
      const stop = setTimeout(() => {
        if (rec.state === "recording") rec.stop();
      }, 60000);
      const release = () => {
        clearInterval(timer);
        clearTimeout(stop);
        close();
      };
      cleanup.current = () => {
        cancelled = true;
        release();
      };
      rec.onstop = async () => {
        release();
        if (cancelled) return;
        set("Processing");
        try {
          const blob = new Blob(chunks, { type: rec.mimeType });
          const parts = clips(await decode(blob));
          setUrl(URL.createObjectURL(blob));
          setRemaining(parts);
        } catch (e) {
          say(e instanceof Error ? e.message : "Try recording again.");
        } finally {
          set("");
          lock(false);
        }
      };
      stopRef.current = () => {
        if (rec.state === "recording") rec.stop();
      };
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      set("");
      lock(false);
      say("Microphone unavailable. Allow access or type your note below.");
    }
  }
  const stopRef = useRef(() => {});
  async function transcribe() {
    set("Transcribing");
    lock(true);
    say("");
    try {
      for (const part of remaining) {
        const res = await fetch("/api/transcribe", {
          method: "POST",
          body: part,
        });
        const data = await res.json();
        if (!res.ok) throw Error(data.error);
        append(data.text);
        setRemaining((old) => old.slice(1));
      }
    } catch (e) {
      say(e instanceof Error ? e.message : "Transcription failed.");
    } finally {
      set("");
      lock(false);
    }
  }
  return (
    <>
      <div className="row">
        <button
          className="btn primary"
          disabled={!!phase && phase !== "Recording"}
          onClick={phase === "Recording" ? () => stopRef.current() : record}
        >
          {phase === "Recording" ? (
            <>
              <Square size={16} fill="currentColor" /> Stop
            </>
          ) : (
            <>
              <Mic size={17} />
              {phase || (url ? "Record again" : "Record")}
            </>
          )}
        </button>
        <small>{phase === "Recording" ? seconds + "s / 60s" : "60s max"}</small>
      </div>
      {url && (
        <>
          <audio controls src={url} />
          {live && remaining.length > 0 && (
            <button className="btn" disabled={!!phase} onClick={transcribe}>
              Transcribe with Saaras
            </button>
          )}
        </>
      )}
      <p role="status">
        {message ||
          (live
            ? "Transcription sends audio to Saaras and appends text below."
            : "Playback only · Type your note below to continue.")}
      </p>
    </>
  );
}
