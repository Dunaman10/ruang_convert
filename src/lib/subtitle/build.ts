import type { Cue, Segment } from "./types";

export type BuildOptions = {
  maxChars: number;
  maxLines: number;
  minDuration: number;
  maxDuration: number;
};

export const DEFAULT_OPTIONS: BuildOptions = { maxChars: 42, maxLines: 2, minDuration: 1, maxDuration: 7 };

const SENTENCE_END = /[.!?…。！？]["'”’)\]]*$/;
const CLAUSE_END = /[,;:、，；：]["'”’)\]]*$/;
/** A silence this long always starts a new cue. */
const MAX_GAP = 1.2;

/** Splits segments into words, interpolating the time of each word from its length. */
export function toWords(segments: Segment[], maxChars: number): Segment[] {
  const words: Segment[] = [];
  for (const segment of segments) {
    const parts = segment.text
      .split(/\s+/)
      .filter(Boolean)
      // A single "word" longer than a line (URL, unspaced script) is cut into pieces.
      .flatMap((word) => word.match(new RegExp(`.{1,${maxChars}}`, "gu")) ?? []);
    const total = parts.reduce((sum, part) => sum + part.length, 0);
    let cursor = segment.start;
    for (const part of parts) {
      const end = cursor + ((segment.end - segment.start) * part.length) / total;
      words.push({ text: part, start: cursor, end });
      cursor = end;
    }
  }
  return words;
}

/** Wraps text into lines of at most `maxChars`, preferring balanced lines and punctuation. */
export function wrap(text: string, maxChars: number, maxLines = 2): string[] {
  if (text.length <= maxChars) return [text];
  const words = text.split(" ");

  if (maxLines === 2) {
    let best: string[] | null = null;
    let bestScore = Infinity;
    for (let i = 1; i < words.length; i++) {
      const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
      if (lines.some((line) => line.length > maxChars)) continue;
      const bonus = SENTENCE_END.test(lines[0]) || CLAUSE_END.test(lines[0]) ? 10 : 0;
      const score = Math.abs(lines[0].length - lines[1].length) - bonus;
      if (score < bestScore) {
        best = lines;
        bestScore = score;
      }
    }
    if (best) return best;
  }

  const lines: string[] = [];
  for (const word of words) {
    const last = lines[lines.length - 1];
    if (last !== undefined && last.length + 1 + word.length <= maxChars) {
      lines[lines.length - 1] = `${last} ${word}`;
    } else {
      lines.push(word);
    }
  }
  return lines;
}

export function buildCues(segments: Segment[], options: Partial<BuildOptions> = {}): Cue[] {
  const { maxChars, maxLines, minDuration, maxDuration } = { ...DEFAULT_OPTIONS, ...options };
  const groups: Segment[][] = [];
  let group: Segment[] = [];
  const textOf = (words: Segment[]) => words.map((w) => w.text).join(" ");
  const flush = () => {
    if (group.length) groups.push(group);
    group = [];
  };

  for (const word of toWords(segments, maxChars)) {
    if (group.length) {
      const previous = group[group.length - 1];
      const text = textOf(group);
      const tooLong = wrap(`${text} ${word.text}`, maxChars, maxLines).length > maxLines;
      const tooSlow = word.end - group[0].start > maxDuration;
      const pause = word.start - previous.end > MAX_GAP;
      const sentence = SENTENCE_END.test(previous.text) && previous.end - group[0].start >= minDuration;
      const clause = CLAUSE_END.test(previous.text) && text.length >= maxChars;
      if (tooLong || tooSlow || pause || sentence || clause) flush();
    }
    group.push(word);
  }
  flush();

  const cues = groups.map((words) => ({
    start: words[0].start,
    end: Math.min(words[words.length - 1].end, words[0].start + maxDuration),
    text: wrap(textOf(words), maxChars, maxLines).join("\n"),
  }));

  // Stretch very short cues into the following silence, and never let cues overlap.
  return cues.map((cue, i) => {
    const nextStart = cues[i + 1]?.start ?? Infinity;
    const end = Math.min(Math.max(cue.end, cue.start + minDuration), nextStart);
    return { ...cue, end: Math.max(end, cue.start + 0.001) };
  });
}
