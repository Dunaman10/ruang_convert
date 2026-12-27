import type { AudioWindow } from "../subtitle/merge";

export type SampleWindow = AudioWindow & { samples: Float32Array };

/** The middle of the quietest 0.2 s between `from` and `to`. */
function quietest(audio: Float32Array, from: number, to: number, rate: number): number {
  const frame = Math.round(rate / 5);
  let best = to;
  let bestEnergy = Infinity;
  // Searching backwards keeps the window as long as possible when levels are equal.
  for (let at = to - frame; at >= from; at -= frame / 2) {
    let energy = 0;
    for (let i = at; i < at + frame; i++) energy += audio[i] * audio[i];
    if (energy < bestEnergy) {
      best = at + frame / 2;
      bestEnergy = energy;
    }
  }
  return best;
}

/**
 * Cuts audio into windows of at most `seconds`. Each cut is placed at a pause in the last
 * part of the window, so no word is split and windows do not need to overlap.
 */
export function* windows(audio: Float32Array, rate = 16000, seconds = 30, search = 10): Generator<SampleWindow> {
  let from = 0;
  while (from < audio.length) {
    let to = audio.length;
    if (to - from > seconds * rate) to = quietest(audio, from + (seconds - search) * rate, from + seconds * rate, rate);
    yield { samples: audio.subarray(from, to), start: from / rate, end: to / rate };
    from = to;
  }
}

/** Whisper invents text on silent input, so such windows are skipped. */
export function isSilent(samples: Float32Array, threshold = 0.001): boolean {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  return Math.sqrt(sum / Math.max(1, samples.length)) < threshold;
}
