// Self-hosts ffmpeg.wasm so that it is served by our own static site.
import { cpSync, mkdirSync } from "node:fs";

mkdirSync("public/ffmpeg", { recursive: true });
const copy = (from, files) => {
  for (const file of files) cpSync(`node_modules/${from}/${file}`, `public/ffmpeg/${file}`);
};
copy("@ffmpeg/core/dist/esm", ["ffmpeg-core.js", "ffmpeg-core.wasm"]);
copy("@ffmpeg/ffmpeg/dist/esm", ["worker.js", "const.js", "errors.js", "utils.js"]);
