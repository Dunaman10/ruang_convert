import type { Cue } from "./types";

export const fmt = (sec: number, sep = ",") => {
  let ms = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(ms / 3_600_000);
  ms %= 3_600_000;
  const m = Math.floor(ms / 60_000);
  ms %= 60_000;
  const s = Math.floor(ms / 1000);
  ms %= 1000;
  const p = (n: number, l = 2) => String(n).padStart(l, "0");
  return `${p(h)}:${p(m)}:${p(s)}${sep}${p(ms, 3)}`;
};

/** Accepts `hh:mm:ss,mmm`, `mm:ss.mmm` or plain seconds. Returns null when invalid. */
export const parseTime = (value: string): number | null => {
  const match = /^(?:(?:(\d+):)?(\d{1,2}):)?(\d+(?:[.,]\d+)?)$/.exec(value.trim());
  if (!match) return null;
  const [, h = "0", m = "0", s] = match;
  return Number(h) * 3600 + Number(m) * 60 + Number(s.replace(",", "."));
};

// A blank line ends a block in SRT/VTT, so cue text must not contain one.
export const cleanText = (text: string) =>
  text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");

export const toSrt = (cues: Cue[]) =>
  cues.map((c, i) => `${i + 1}\n${fmt(c.start)} --> ${fmt(c.end)}\n${cleanText(c.text)}\n`).join("\n");

export const toTxt = (cues: Cue[]) =>
  cues.map((c) => cleanText(c.text).replace(/\n/g, " ")).filter(Boolean).join("\n");

export const parseSrt = (input: string): Cue[] => {
  const cues: Cue[] = [];
  for (const block of input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split(/\n{2,}/)) {
    const lines = block.split("\n").filter((line) => line.trim() !== "");
    const timing = lines.findIndex((line) => line.includes("-->"));
    if (timing < 0) continue;
    const [start, end] = lines[timing].split("-->").map((part) => parseTime(part));
    if (start == null || end == null) continue;
    cues.push({ start, end, text: lines.slice(timing + 1).join("\n") });
  }
  return cues;
};
