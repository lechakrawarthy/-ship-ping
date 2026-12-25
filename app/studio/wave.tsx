import { useEffect, useRef } from "react";
export function Wave({ stream }: { stream: MediaStream | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const audio = stream ? new AudioContext() : null;
    const analyser = audio?.createAnalyser();
    if (audio && stream && analyser)
      audio.createMediaStreamSource(stream).connect(analyser);
    const values = new Uint8Array(1024);
    let frame = 0;
    function paint() {
      if (!ctx) return;
      ctx.clearRect(0, 0, 400, 84);
      analyser?.getByteTimeDomainData(values);
      ctx.fillStyle = stream ? "#ef5119" : "#8a7061";
      for (let i = 0; i < 50; i++) {
        const level = stream
          ? Math.abs(values[i * 18] - 128) / 20
          : Math.abs(Math.sin(i * 0.52) * Math.cos(i * 0.19)) * 0.63;
        const height = 6 + Math.min(level, 1) * 72;
        ctx.fillRect(i * 8, 42 - height / 2, 4, height);
      }
      if (stream) frame = requestAnimationFrame(paint);
    }
    paint();
    return () => {
      cancelAnimationFrame(frame);
      void audio?.close();
    };
  }, [stream]);
  return <canvas ref={ref} width={400} height={84} aria-hidden="true" />;
}
