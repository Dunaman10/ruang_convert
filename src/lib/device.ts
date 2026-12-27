export type Mode = "fast" | "balanced" | "accurate";
export type Device = "webgpu" | "wasm";

export type DeviceInfo = {
  device: Device;
  f16: boolean;
  mobile: boolean;
  /** A GPU fast enough to also run the decoder (discrete NVIDIA, Apple silicon). */
  strongGpu: boolean;
};

type Adapter = { features: Set<string>; info?: { vendor?: string } };

export async function detectDevice(): Promise<DeviceInfo> {
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  try {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<Adapter | null> } }).gpu;
    const adapter = await gpu?.requestAdapter();
    if (adapter) {
      const strongGpu = /nvidia|apple/i.test(adapter.info?.vendor ?? "");
      return { device: "webgpu", f16: adapter.features.has("shader-f16"), mobile, strongGpu };
    }
  } catch {
    // fall through to WASM
  }
  return { device: "wasm", f16: false, mobile, strongGpu: false };
}

export const recommendMode = ({ device, mobile }: DeviceInfo): Mode =>
  device === "webgpu" && !mobile ? "balanced" : "fast";

export const isModeAvailable = (mode: Mode, info: DeviceInfo) => mode !== "accurate" || info.device === "webgpu";

/** Model repositories. The "_timestamped" exports support per-word timestamps. */
export const MODELS: Record<Mode, string> = {
  fast: "onnx-community/whisper-base_timestamped",
  balanced: "onnx-community/whisper-small_timestamped",
  accurate: "onnx-community/whisper-large-v3-turbo_timestamped",
};

/**
 * Where each half of the model runs. The decoder works token by token, which is very slow
 * on integrated GPUs: there it runs on the CPU and only the encoder uses the GPU.
 * (Measured on a Radeon iGPU with whisper-small: 114 s -> 29 s per 30 s of audio.)
 */
export function modelPlacement(mode: Mode, { device, f16, strongGpu }: DeviceInfo) {
  if (device === "wasm") return { device: "wasm", dtype: "q8" } as const;
  if (mode === "accurate") {
    const dtype = f16 ? "q4f16" : "q4";
    return { device: "webgpu", dtype: { encoder_model: dtype, decoder_model_merged: dtype } } as const;
  }
  return {
    device: { encoder_model: "webgpu", decoder_model_merged: strongGpu ? "webgpu" : "wasm" },
    dtype: { encoder_model: f16 ? "fp16" : "fp32", decoder_model_merged: strongGpu ? "q4" : "q8" },
  } as const;
}

/** Download size in MB, measured from the files on Hugging Face. */
export function modelSizeMb(mode: Mode, { device, f16, strongGpu }: DeviceInfo): number {
  if (device === "wasm") return { fast: 77, balanced: 249, accurate: 1085 }[mode];
  if (mode === "accurate") return f16 ? 564 : 759;
  const encoder = { fast: f16 ? 41 : 82, balanced: f16 ? 177 : 353 }[mode];
  const decoder = { fast: strongGpu ? 124 : 54, balanced: strongGpu ? 233 : 157 }[mode];
  return encoder + decoder;
}

export const AUDIO_LANGUAGES = [
  "id", "en", "ms", "jv", "su", "ar", "zh", "ja", "ko", "hi", "th", "vi",
  "es", "pt", "fr", "de", "it", "nl", "ru", "tr",
] as const;
