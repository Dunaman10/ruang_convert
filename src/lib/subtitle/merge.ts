import type { Segment } from "./types";

export type ModelChunk = { text: string; timestamp: [number, number | null] };

/** Position of a window in the whole audio, in seconds. */
export type AudioWindow = { start: number; end: number };

/** Appends the chunks of one window to `segments`, shifting timestamps to absolute positions. */
export function mergeWindow(segments: Segment[], chunks: ModelChunk[], window: AudioWindow): Segment[] {
  const merged = [...segments];
  for (const chunk of chunks) {
    const text = chunk.text.trim();
    if (!text) continue;
    const [rawStart, rawEnd] = chunk.timestamp;
    // Whisper can place timestamps past the end of the audio it was given.
    const start = Math.min(window.end, window.start + Math.max(0, rawStart ?? 0));
    const end = Math.max(start, Math.min(window.end, window.start + (rawEnd ?? Infinity)));
    merged.push({ text, start, end });
  }
  return merged;
}
