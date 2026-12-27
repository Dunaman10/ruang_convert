import { cleanText, fmt } from "./srt";
import type { Cue } from "./types";

// "<" and "&" start markup in WebVTT.
const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const toVtt = (cues: Cue[]) =>
  "WEBVTT\n\n" +
  cues.map((c) => `${fmt(c.start, ".")} --> ${fmt(c.end, ".")}\n${escape(cleanText(c.text))}\n`).join("\n");
