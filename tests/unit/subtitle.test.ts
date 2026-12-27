import { describe, expect, it } from "vitest";
import { isSilent, windows } from "@/lib/audio/windows";
import { buildCues, wrap } from "@/lib/subtitle/build";
import { mergeWithNext, splitCue } from "@/lib/subtitle/edit";
import { mergeWindow } from "@/lib/subtitle/merge";
import { fmt, parseSrt, parseTime, toSrt, toTxt } from "@/lib/subtitle/srt";
import { toVtt } from "@/lib/subtitle/vtt";

const long =
  "Selamat datang di Ruang Convert, website pengubah audio ke subtitle yang berjalan sepenuhnya di browser Anda tanpa mengunggah file ke server mana pun. Semua proses gratis.";

describe("time formatting", () => {
  it("formats hours, minutes, seconds and milliseconds", () => {
    expect(fmt(3661.5)).toBe("01:01:01,500");
    expect(fmt(1.2, ".")).toBe("00:00:01.200");
    expect(fmt(59.9996)).toBe("00:01:00,000");
  });
  it("parses times", () => {
    expect(parseTime("01:01:01,500")).toBe(3661.5);
    expect(parseTime("02:03.5")).toBe(123.5);
    expect(parseTime("abc")).toBeNull();
  });
});

describe("SRT / VTT / TXT", () => {
  const cues = [
    { start: 1.2, end: 4.05, text: "Selamat datang di Ruang Convert,\nwebsite pengubah audio ke subtitle." },
    { start: 3661.5, end: 3663, text: "Halo" },
  ];
  it("round-trips through parseSrt", () => {
    expect(parseSrt(toSrt(cues))).toEqual(cues);
  });
  it("keeps blank lines out of a cue", () => {
    expect(parseSrt(toSrt([{ start: 0, end: 1, text: "a\n\nb" }]))[0].text).toBe("a\nb");
  });
  it("writes VTT with escaped text", () => {
    expect(toVtt([{ start: 0, end: 1, text: "a < b & c" }])).toBe(
      "WEBVTT\n\n00:00:00.000 --> 00:00:01.000\na &lt; b &amp; c\n",
    );
  });
  it("writes plain text, one cue per line", () => {
    expect(toTxt(cues).split("\n")).toHaveLength(2);
  });
});

describe("cue building", () => {
  const cues = buildCues([{ text: long, start: 0, end: 20 }]);

  it("keeps at most 42 characters per line and 2 lines per cue", () => {
    for (const cue of cues) {
      const lines = cue.text.split("\n");
      expect(lines.length).toBeLessThanOrEqual(2);
      for (const line of lines) expect(line.length).toBeLessThanOrEqual(42);
    }
  });
  it("keeps every word", () => {
    expect(cues.map((c) => c.text).join(" ").replace(/\n/g, " ")).toBe(long);
  });
  it("lasts 1-7 seconds without overlapping", () => {
    cues.forEach((cue, i) => {
      expect(cue.end - cue.start).toBeLessThanOrEqual(7);
      expect(cue.end - cue.start).toBeGreaterThanOrEqual(1);
      if (cues[i + 1]) expect(cue.end).toBeLessThanOrEqual(cues[i + 1].start);
    });
  });
  it("starts a new cue after a pause", () => {
    const result = buildCues([
      { text: "satu", start: 0, end: 0.5 },
      { text: "dua", start: 5, end: 5.5 },
    ]);
    expect(result.map((c) => c.text)).toEqual(["satu", "dua"]);
  });
  it("cuts a word that is longer than a line", () => {
    for (const line of wrap("a".repeat(10), 42)) expect(line.length).toBeLessThanOrEqual(42);
    const [cue] = buildCues([{ text: "x".repeat(60), start: 0, end: 3 }]);
    expect(cue.text.split("\n").every((line) => line.length <= 42)).toBe(true);
  });
});

describe("window merging", () => {
  const window = { start: 29, end: 40 };

  it("shifts timestamps to absolute positions", () => {
    const result = mergeWindow([], [{ text: " halo", timestamp: [2, 3] }], window);
    expect(result).toEqual([{ text: "halo", start: 31, end: 32 }]);
  });
  it("keeps timestamps inside the window", () => {
    expect(mergeWindow([], [{ text: "ya", timestamp: [1, null] }], window)[0].end).toBe(40);
    expect(mergeWindow([], [{ text: "ya", timestamp: [20, 25] }], window)[0]).toMatchObject({ start: 40, end: 40 });
  });
});

describe("audio windows", () => {
  it("covers all samples once, in windows of at most 30 s", () => {
    const result = [...windows(new Float32Array(16000 * 65).fill(0.1))];
    expect(result.reduce((sum, w) => sum + w.samples.length, 0)).toBe(16000 * 65);
    result.forEach((w, i) => {
      expect(w.end - w.start).toBeLessThanOrEqual(30);
      expect(w.start).toBe(i ? result[i - 1].end : 0);
    });
  });
  it("cuts at a pause", () => {
    const audio = new Float32Array(16000 * 40).fill(0.1);
    audio.fill(0, 16000 * 24, 16000 * 25);
    const [first] = windows(audio);
    expect(first.end).toBeGreaterThanOrEqual(24);
    expect(first.end).toBeLessThanOrEqual(25);
  });
  it("detects silence", () => {
    expect(isSilent(new Float32Array(100))).toBe(true);
    expect(isSilent(new Float32Array(100).fill(0.1))).toBe(false);
  });
});

describe("cue editing", () => {
  const cues = [
    { id: "a", start: 0, end: 4, text: "satu dua tiga empat" },
    { id: "b", start: 4, end: 6, text: "lima" },
  ];
  it("merges with the next cue", () => {
    expect(mergeWithNext(cues, 0, 42)).toEqual([{ id: "a", start: 0, end: 6, text: "satu dua tiga empat lima" }]);
    expect(mergeWithNext(cues, 1, 42)).toBe(cues);
  });
  it("splits near the middle", () => {
    const [first, second] = splitCue(cues, 0, 42);
    expect([first.text, second.text]).toEqual(["satu dua", "tiga empat"]);
    expect(first.end).toBe(second.start);
    expect(second.end).toBe(4);
  });
});
