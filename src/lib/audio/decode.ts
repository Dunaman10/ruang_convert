import { MAX_DURATION_SECONDS } from "../limits";

export const SAMPLE_RATE = 16000;

export class DecodeError extends Error {
  constructor(public code: "unsupported" | "tooLong" | "noAudio") {
    super(code);
  }
}

export function mixToMono(buffer: AudioBuffer): Float32Array {
  if (buffer.numberOfChannels === 1) return buffer.getChannelData(0).slice();
  const mono = new Float32Array(buffer.length);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) mono[i] += data[i] / buffer.numberOfChannels;
  }
  return mono;
}

export async function decodeTo16kMono(file: File): Promise<Float32Array> {
  let audio: Float32Array;
  try {
    const ctx = new AudioContext({ sampleRate: SAMPLE_RATE }); // the browser resamples for us
    try {
      audio = mixToMono(await ctx.decodeAudioData(await file.arrayBuffer()));
    } finally {
      void ctx.close();
    }
  } catch {
    // mkv / rare codecs / very large files: lazy-load ffmpeg.wasm
    const { decodeWithFfmpegWasm } = await import("./ffmpeg");
    audio = await decodeWithFfmpegWasm(file);
  }
  if (audio.length === 0) throw new DecodeError("noAudio");
  if (audio.length / SAMPLE_RATE > MAX_DURATION_SECONDS) throw new DecodeError("tooLong");
  return audio;
}
