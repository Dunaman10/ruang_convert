# Ruang Convert

Audio/video → SRT, VTT and TXT subtitles. Free, no login, and the file never leaves the browser.
UI in Bahasa Indonesia (`/id`) and English (`/en`).

Whisper runs in a Web Worker through [Transformers.js](https://huggingface.co/docs/transformers.js)
(WebGPU, with a WASM fallback). Vercel only serves static files.

## Development

Needs Node.js 20.9 or newer.

```sh
npm install
npm run dev        # http://localhost:3000
```

## Checks

```sh
npm run lint
npm run typecheck
npm test                          # unit tests
npm run build
npx playwright install chromium   # once
npx playwright test               # browser tests with a mocked model
npm run test:real                 # optional: real whisper-tiny (downloads it)
```

## Model download sizes and speed

Measured from the files on Hugging Face (MB). Models are cached by the browser.

| Mode | Model | Integrated GPU (with `shader-f16` / without) | NVIDIA or Apple GPU | WASM |
|---|---|---|---|---|
| Fast | whisper-base | 95 / 136 | 165 / 206 | 77 |
| Balanced (default) | whisper-small | 334 / 510 | 410 / 586 | 249 |
| Accurate | whisper-large-v3-turbo | 564 / 759 | 564 / 759 | WebGPU only |

On integrated GPUs the encoder runs on the GPU and the decoder on the CPU, with several threads
(this needs the COOP/COEP headers set in `next.config.ts`). Measured for Balanced on a Ryzen 5
5500U, per 30 s of Indonesian speech: 114 s with everything on the GPU, about 20 s now.
The NVIDIA/Apple choice is a heuristic that has not been measured.

The `_timestamped` exports are used, with sentence timestamps.

## Limits

- 2 GB per file and 3 hours of audio.
- The tab must stay open while processing.
- The audio language is chosen by the user; it is not auto-detected.

## Deploy

Push to GitHub and import the repository in Vercel (Hobby). No environment variables or API keys.

## Third-party notice

`npm run build` copies [ffmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm) into `public/ffmpeg/`.
`@ffmpeg/core` is GPL-2.0-or-later licensed. It is loaded only for files the browser cannot decode.

## Not built yet (roadmap phase 3)

Subtitle translation, burning subtitles into video, and batch processing.
