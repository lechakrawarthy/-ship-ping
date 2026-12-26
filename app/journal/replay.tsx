import { useState, useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, Play, Pause } from "lucide-react";
import { chapters } from "../../lib/replay";
import { PublicEntry } from "../../lib/radar";
import shipped from "../../ship-ping.json";
import "./replay.css";

export function Replay({ entries }: { entries: PublicEntry[] }) {
  const story = chapters([...entries].reverse());
  const [index, jump] = useState(0);
  const [playing, play] = useState(false);
  const [problem, say] = useState("");
  const audio = useRef<HTMLAudioElement>(null);
  const current = story[index];
  const recording = shipped.find(
    (e) => e.url === current.url && e.text === current.text,
  );
  const src = recording
    ? "/replay/" + recording.url.split("/").pop()?.slice(0, 7) + ".mp3"
    : undefined;
  useEffect(() => {
    const player = audio.current;
    if (!playing) return;
    let active = true;
    const advance = () => {
      if (index < story.length - 1) jump(index + 1);
      else play(false);
    };
    const fail = () => {
      if (active) {
        play(false);
        say(
          "Audio unavailable. Read the transcript or select another chapter.",
        );
      }
    };
    if (src && player) {
      player.onended = advance;
      player.play().catch(fail);
    } else if ("speechSynthesis" in window) {
      const voice = new SpeechSynthesisUtterance(current.text);
      voice.onend = advance;
      voice.onerror = fail;
      window.speechSynthesis.speak(voice);
    } else fail();
    return () => {
      active = false;
      if (player) {
        player.onended = null;
        player.pause();
      } else window.speechSynthesis?.cancel();
    };
  }, [index, playing, src, current.text, story.length]);
  function select(i: number) {
    play(false);
    say("");
    jump(i);
  }
  return (
    <section className="replay" aria-label="Journey Replay">
      <div className="track">
        {story.map((r, i) => (
          <button
            key={i}
            aria-label={"Chapter " + (i + 1)}
            aria-current={i === index}
            onClick={() => select(i)}
          />
        ))}
      </div>
      <small>
        JOURNEY REPLAY / {index + 1} OF {story.length}
      </small>
      <h3>
        {new Date(current.date + "T12:00:00Z").toLocaleDateString("en-IN", {
          day: "numeric",
          month: "long",
          timeZone: "Asia/Kolkata",
        })}
      </h3>
      <p aria-live="polite">{current.text}</p>
      {src && <audio key={src} preload="metadata" ref={audio} src={src} />}
      <div className="transport">
        <button
          className="btn dark"
          onClick={() => {
            say("");
            if (audio.current?.ended) audio.current.currentTime = 0;
            play(!playing);
          }}
        >
          {playing ? <Pause size={18} /> : <Play size={18} />}{" "}
          {playing ? "Pause" : "Play story"}
        </button>
        <button
          aria-label="Previous chapter"
          disabled={!index}
          onClick={() => select(index - 1)}
        >
          <ChevronLeft />
        </button>
        <button
          aria-label="Next chapter"
          disabled={index === story.length - 1}
          onClick={() => select(index + 1)}
        >
          <ChevronRight />
        </button>
      </div>
      <small>
        {src
          ? "AI narration · Sarvam Bulbul"
          : "Device narration · Uses your browser’s speech service"}
      </small>
      <p role="status">{problem}</p>
    </section>
  );
}
