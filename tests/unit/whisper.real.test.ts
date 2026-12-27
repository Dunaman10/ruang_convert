// Optional: transcribes the fixture with a real model (downloads whisper-tiny).
// Run with: npm run test:real
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe.runIf(process.env.REAL_MODEL === "1")("whisper-tiny", () => {
  it("transcribes the 5 second fixture", { timeout: 300_000 }, async () => {
    const { pipeline } = await import("@huggingface/transformers");
    const wav = readFileSync("tests/fixtures/sample-en.wav");
    const data = wav.subarray(wav.indexOf("data") + 8);
    const audio = new Float32Array(data.length / 2);
    for (let i = 0; i < audio.length; i++) audio[i] = data.readInt16LE(i * 2) / 32768;

    const asr = await pipeline("automatic-speech-recognition", "onnx-community/whisper-tiny_timestamped", {
      dtype: "q8",
    });
    const output = await asr(audio, { language: "en", task: "transcribe", return_timestamps: "word" });
    const result = Array.isArray(output) ? output[0] : output;
    expect(result.text.toLowerCase()).toContain("subtitle");
    expect(result.chunks?.length).toBeGreaterThan(3);
  });
});
