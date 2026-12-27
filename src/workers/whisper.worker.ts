import {
  env,
  pipeline,
  WhisperTextStreamer,
  type AutomaticSpeechRecognitionPipeline,
  type ProgressInfo,
  type WhisperTokenizer,
} from "@huggingface/transformers";
import { isSilent, windows } from "@/lib/audio/windows";
import { MODELS, modelPlacement } from "@/lib/device";
import type { ModelChunk } from "@/lib/subtitle/merge";
import type { WorkerRequest, WorkerResponse } from "./protocol";

let asr: AutomaticSpeechRecognitionPipeline | undefined;

const send = (message: WorkerResponse) => self.postMessage(message);

async function load({ mode, info }: Extract<WorkerRequest, { type: "load" }>) {
  // One thread per physical core. Threads need cross-origin isolation (see next.config.ts).
  if (self.crossOriginIsolated && env.backends.onnx.wasm) {
    env.backends.onnx.wasm.numThreads = Math.min(8, Math.ceil(navigator.hardwareConcurrency / 2));
  }
  const files = new Map<string, { loaded: number; total: number }>();
  asr = await pipeline("automatic-speech-recognition", MODELS[mode], {
    ...modelPlacement(mode, info),
    progress_callback: (event: ProgressInfo) => {
      if (event.status !== "progress") return;
      files.set(event.file, { loaded: event.loaded, total: event.total });
      let loaded = 0;
      let total = 0;
      for (const file of files.values()) {
        loaded += file.loaded;
        total += file.total;
      }
      send({ type: "model-progress", loaded, total });
    },
  });
  send({ type: "ready" });
}

async function transcribe({ audio, language }: Extract<WorkerRequest, { type: "transcribe" }>) {
  if (!asr) throw new Error("Model is not loaded");
  const duration = audio.length / 16000;

  // Cut into windows of at most 30 s ourselves, which gives progress and keeps memory flat.
  for (const { samples, start, end } of windows(audio)) {
    let chunks: ModelChunk[] = [];
    if (!isSilent(samples)) {
      // Reports each finished sentence, so the bar also moves inside a window.
      const streamer = new WhisperTextStreamer(asr.tokenizer as WhisperTokenizer, {
        callback_function: () => {},
        on_chunk_end: (time) => send({ type: "progress", progress: Math.min(end, start + time) / duration }),
      });
      // Sentence timestamps: per-word ones make decoding about 30 % slower.
      const output = await asr(samples, { language, task: "transcribe", return_timestamps: true, streamer });
      chunks = (Array.isArray(output) ? output[0] : output).chunks as ModelChunk[];
    }
    send({ type: "chunk", window: { start, end }, chunks });
    send({ type: "progress", progress: end / duration });
  }
  send({ type: "done" });
}

self.onmessage = async ({ data }: MessageEvent<WorkerRequest>) => {
  try {
    if (data.type === "load") await load(data);
    else await transcribe(data);
  } catch (error) {
    send({ type: "error", stage: data.type, message: error instanceof Error ? error.message : String(error) });
  }
};
