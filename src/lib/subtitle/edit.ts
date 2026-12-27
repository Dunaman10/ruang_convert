import { wrap } from "./build";
import type { Cue } from "./types";

export type EditableCue = Cue & { id: string };

export const withIds = (cues: Cue[]): EditableCue[] => cues.map((cue) => ({ ...cue, id: crypto.randomUUID() }));

const flat = (text: string) => text.replace(/\s+/g, " ").trim();

/** Joins cue `index` with the one after it. */
export function mergeWithNext(cues: EditableCue[], index: number, maxChars: number): EditableCue[] {
  const current = cues[index];
  const next = cues[index + 1];
  if (!current || !next) return cues;
  const text = wrap(flat(`${current.text} ${next.text}`), maxChars).join("\n");
  return cues.toSpliced(index, 2, { ...current, end: next.end, text });
}

/** Splits cue `index` at the word boundary closest to its middle. */
export function splitCue(cues: EditableCue[], index: number, maxChars: number): EditableCue[] {
  const cue = cues[index];
  if (!cue) return cues;
  const words = flat(cue.text).split(" ");
  if (words.length < 2) return cues;
  const full = words.join(" ");
  let cut = 1;
  for (let i = 2; i < words.length; i++) {
    const distance = (n: number) => Math.abs(words.slice(0, n).join(" ").length - full.length / 2);
    if (distance(i) < distance(cut)) cut = i;
  }
  const first = words.slice(0, cut).join(" ");
  const second = words.slice(cut).join(" ");
  const middle = cue.start + ((cue.end - cue.start) * first.length) / (first.length + second.length);
  return cues.toSpliced(
    index,
    1,
    { ...cue, end: middle, text: wrap(first, maxChars).join("\n") },
    { id: crypto.randomUUID(), start: middle, end: cue.end, text: wrap(second, maxChars).join("\n") },
  );
}
