import { create } from "zustand";
import type { WorkerResponse } from "@/workers/protocol";
import { decodeTo16kMono, DecodeError, SAMPLE_RATE } from "./audio/decode";
import { detectDevice, isModeAvailable, recommendMode, type DeviceInfo, type Mode } from "./device";
import { MAX_DURATION_SECONDS, MAX_FILE_BYTES } from "./limits";
import { clearSession, loadSession, saveMedia, saveSession } from "./session";
import { buildCues, DEFAULT_OPTIONS } from "./subtitle/build";
import { mergeWithNext, splitCue, withIds, type EditableCue } from "./subtitle/edit";
import { mergeWindow } from "./subtitle/merge";
import type { Segment } from "./subtitle/types";

export type Stage = "idle" | "loading_model" | "decoding" | "transcribing" | "done" | "cancelled" | "error";
export type ErrorCode = "tooLarge" | "tooLong" | "unsupported" | "noAudio" | "noSpeech" | "model" | "transcribe";

export const isBusy = (stage: Stage) => stage === "loading_model" || stage === "decoding" || stage === "transcribing";

type State = {
  stage: Stage;
  file: File | null;
  fileName: string;
  device: DeviceInfo | null;
  mode: Mode;
  language: string;
  maxChars: number;
  download: { loaded: number; total: number };
  progress: number;
  /** Estimated seconds left, or null while unknown. */
  eta: number | null;
  cues: EditableCue[];
  error: ErrorCode | null;
  errorDetail: string;

  init(): Promise<void>;
  setFile(file: File): void;
  setOptions(options: Partial<Pick<State, "mode" | "language" | "maxChars">>): void;
  start(): void;
  cancel(): void;
  reset(): void;
  updateCue(id: string, patch: Partial<Omit<EditableCue, "id">>): void;
  mergeCue(index: number): void;
  splitCue(index: number): void;
  deleteCue(id: string): void;
};

let worker: Worker | null = null;
/** Model currently held by the worker, so that a second run skips loading. */
let loadedModel = "";
/** Incremented on every run/cancel so that late results are ignored. */
let run = 0;
let initialized = false;

function stopWorker() {
  worker?.terminate();
  worker = null;
  loadedModel = "";
}

/** Reads the duration from metadata, so over-long files are rejected before any work. */
function readDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const media = document.createElement("video");
    const url = URL.createObjectURL(file);
    const finish = (duration: number) => {
      URL.revokeObjectURL(url);
      resolve(duration);
    };
    media.preload = "metadata";
    media.onloadedmetadata = () => finish(media.duration);
    media.onerror = () => finish(0);
    media.src = url;
  });
}

export const useStore = create<State>()((set, get) => {
  const fail = (error: ErrorCode, errorDetail = "") => {
    stopWorker();
    set({ stage: "error", error, errorDetail });
  };

  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  const persist = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const { fileName, language, cues, stage } = get();
      if (stage === "done") void saveSession({ fileName, language, cues });
    }, 300);
  };

  const editCues = (cues: EditableCue[]) => {
    set({ cues });
    persist();
  };

  return {
    stage: "idle",
    file: null,
    fileName: "",
    device: null,
    mode: "balanced",
    language: "id",
    maxChars: DEFAULT_OPTIONS.maxChars,
    download: { loaded: 0, total: 0 },
    progress: 0,
    eta: null,
    cues: [],
    error: null,
    errorDetail: "",

    async init() {
      if (initialized) return;
      initialized = true;
      window.addEventListener("beforeunload", (event) => {
        if (isBusy(get().stage)) event.preventDefault();
      });
      const [device, session] = await Promise.all([detectDevice(), loadSession()]);
      set({ device, mode: recommendMode(device) });
      if (session && get().stage === "idle" && !get().file) {
        const { file, fileName, language, cues } = session;
        set({ stage: "done", file, fileName, language, cues });
      }
    },

    setFile(file) {
      if (isBusy(get().stage)) return;
      const tooLarge = file.size > MAX_FILE_BYTES;
      set({
        file: tooLarge ? null : file,
        fileName: file.name,
        cues: [],
        stage: tooLarge ? "error" : "idle",
        error: tooLarge ? "tooLarge" : null,
        errorDetail: "",
      });
      if (tooLarge) return;
      void readDuration(file).then((duration) => {
        if (get().file !== file || !Number.isFinite(duration) || duration <= MAX_DURATION_SECONDS) return;
        stopWorker();
        run++;
        set({ file: null, stage: "error", error: "tooLong" });
      });
    },

    setOptions(options) {
      set(options);
    },

    start() {
      const { file, device, mode, language, maxChars, stage } = get();
      if (!file || !device || isBusy(stage) || !isModeAvailable(mode, device)) return;
      const id = ++run;
      const modelKey = mode;
      let segments: Segment[] = [];
      let startedAt = 0;

      set({
        stage: "loading_model",
        download: { loaded: 0, total: 0 },
        progress: 0,
        eta: null,
        cues: [],
        error: null,
        errorDetail: "",
      });

      const decodeAndSend = async () => {
        set({ stage: "decoding" });
        try {
          const audio = await decodeTo16kMono(file);
          if (id !== run || !worker) return;
          console.info(`Audio: ${(audio.length / SAMPLE_RATE).toFixed(1)} s`);
          set({ stage: "transcribing" });
          startedAt = performance.now();
          worker.postMessage({ type: "transcribe", audio, language }, [audio.buffer]);
        } catch (error) {
          if (id !== run) return;
          fail(error instanceof DecodeError ? error.code : "unsupported", String(error));
        }
      };

      if (modelKey !== loadedModel) stopWorker();
      const reuse = worker !== null;
      worker ??= new Worker(new URL("../workers/whisper.worker.ts", import.meta.url), { type: "module" });

      worker.onerror = (event) => {
        if (id === run) fail(get().stage === "loading_model" ? "model" : "transcribe", event.message);
      };
      worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
        if (id !== run) return;
        switch (data.type) {
          case "model-progress":
            set({ download: { loaded: data.loaded, total: data.total } });
            break;
          case "ready":
            loadedModel = modelKey;
            void decodeAndSend();
            break;
          case "chunk":
            segments = mergeWindow(segments, data.chunks, data.window);
            break;
          case "progress": {
            const elapsed = (performance.now() - startedAt) / 1000;
            set({ progress: data.progress, eta: (elapsed / data.progress) * (1 - data.progress) });
            break;
          }
          case "done": {
            const cues = withIds(buildCues(segments, { maxChars }));
            if (!cues.length) return fail("noSpeech");
            set({ stage: "done", cues, eta: null });
            void saveMedia(file);
            persist();
            break;
          }
          case "error":
            fail(data.stage === "load" ? "model" : "transcribe", data.message);
        }
      };

      if (reuse) void decodeAndSend();
      else worker.postMessage({ type: "load", mode, info: device });
    },

    cancel() {
      run++;
      stopWorker(); // the only way to interrupt a running model immediately
      set({ stage: "cancelled", eta: null });
    },

    reset() {
      run++;
      if (isBusy(get().stage)) stopWorker();
      void clearSession();
      set({ stage: "idle", file: null, fileName: "", cues: [], error: null, errorDetail: "" });
    },

    updateCue: (id, patch) => editCues(get().cues.map((cue) => (cue.id === id ? { ...cue, ...patch } : cue))),
    mergeCue: (index) => editCues(mergeWithNext(get().cues, index, get().maxChars)),
    splitCue: (index) => editCues(splitCue(get().cues, index, get().maxChars)),
    deleteCue: (id) => editCues(get().cues.filter((cue) => cue.id !== id)),
  };
});
