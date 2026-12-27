import { FFFSType, FFmpeg } from "@ffmpeg/ffmpeg";
import { MAX_DURATION_SECONDS } from "../limits";
import { DecodeError, SAMPLE_RATE } from "./decode";

export async function decodeWithFfmpegWasm(file: File): Promise<Float32Array> {
  const ffmpeg = new FFmpeg();
  try {
    const base = `${location.origin}/ffmpeg`;
    await ffmpeg.load({
      classWorkerURL: `${base}/worker.js`,
      coreURL: `${base}/ffmpeg-core.js`,
      wasmURL: `${base}/ffmpeg-core.wasm`,
    });
    // WORKERFS reads the file in place instead of copying it into memory.
    await ffmpeg.createDir("/input");
    await ffmpeg.mount(FFFSType.WORKERFS, { files: [file] }, "/input");
    const code = await ffmpeg.exec([
      "-i", `/input/${file.name}`,
      "-vn", "-ac", "1", "-ar", String(SAMPLE_RATE),
      // Stop just past the limit so that over-long files are detected, not exhausted.
      "-t", String(MAX_DURATION_SECONDS + 1),
      "-f", "f32le", "out.pcm",
    ]);
    if (code !== 0) throw new DecodeError("unsupported");
    const data = (await ffmpeg.readFile("out.pcm")) as Uint8Array;
    return new Float32Array(data.buffer, data.byteOffset, Math.floor(data.byteLength / 4)).slice();
  } catch (error) {
    throw error instanceof DecodeError ? error : new DecodeError("unsupported");
  } finally {
    ffmpeg.terminate();
  }
}
