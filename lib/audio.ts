// Resample browser audio to 16 kHz mono PCM for predictable clip sizes.
export async function decode(blob: Blob) {
  const context = new AudioContext({ sampleRate: 16000 });
  try {
    const audio = await context.decodeAudioData(await blob.arrayBuffer());
    const samples = audio.getChannelData(0).slice(0, 60 * 16000);
    if (samples.length < 4800 || !samples.some((n) => Math.abs(n) > 0.006))
      throw Error("No speech detected. Try again closer to the mic.");
    return samples;
  } finally {
    await context.close();
  }
}
export function clips(samples: Float32Array) {
  const result: Blob[] = [];
  // For long notes split near the middle, preferring a low-energy boundary.
  let cut = samples.length;
  if (cut > 480000) {
    let best = Infinity;
    for (
      let i = Math.max(
        samples.length - 480000,
        Math.floor(samples.length / 2) - 16000,
      );
      i <= Math.min(480000, samples.length / 2 + 16000);
      i += 160
    ) {
      let energy = 0;
      for (let j = i - 80; j < i + 80; j++) energy += samples[j] ** 2;
      if (energy < best) {
        cut = i;
        best = energy;
      }
    }
  }
  for (const part of [samples.subarray(0, cut), samples.subarray(cut)]) {
    if (!part.length) continue;
    const buffer = new ArrayBuffer(44 + part.length * 2);
    const view = new DataView(buffer);
    const str = (offset: number, value: string) =>
      new Uint8Array(buffer, offset, value.length).set(
        new TextEncoder().encode(value),
      );
    str(0, "RIFF");
    view.setUint32(4, buffer.byteLength - 8, true);
    str(8, "WAVEfmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, 16000, true);
    view.setUint32(28, 32000, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    str(36, "data");
    view.setUint32(40, buffer.byteLength - 44, true);
    part.forEach((v, i) =>
      view.setInt16(44 + 2 * i, Math.max(-1, Math.min(1, v)) * 32767, true),
    );
    result.push(new Blob([buffer], { type: "audio/wav" }));
  }
  return result;
}
