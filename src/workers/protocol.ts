import type { DeviceInfo, Mode } from "@/lib/device";
import type { AudioWindow, ModelChunk } from "@/lib/subtitle/merge";

export type WorkerRequest =
  | { type: "load"; mode: Mode; info: DeviceInfo }
  | { type: "transcribe"; audio: Float32Array; language: string };

export type WorkerResponse =
  | { type: "model-progress"; loaded: number; total: number }
  | { type: "ready" }
  | { type: "chunk"; window: AudioWindow; chunks: ModelChunk[] }
  /** Share of the audio that is done, from 0 to 1. */
  | { type: "progress"; progress: number }
  | { type: "done" }
  | { type: "error"; stage: "load" | "transcribe"; message: string };
