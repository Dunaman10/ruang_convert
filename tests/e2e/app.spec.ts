import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const FIXTURE = "tests/fixtures/sample-en.wav";

/** Replaces the Whisper worker, so that CI never downloads a model. */
async function mockWorker(page: Page) {
  await page.addInitScript(() => {
    const RealWorker = window.Worker;
    class MockWorker {
      onmessage: ((event: { data: unknown }) => void) | null = null;
      onerror: null = null;
      postMessage(request: { type: string }) {
        const reply = (data: unknown, delay = 50) => setTimeout(() => this.onmessage?.({ data }), delay);
        if (request.type === "load") return void reply({ type: "ready" });
        reply({
          type: "chunk",
          window: { start: 0, end: 5 },
          chunks: [
            { text: " Selamat datang", timestamp: [0.2, 1.4] },
            { text: " di Ruang Convert.", timestamp: [1.4, 2.8] },
          ],
        });
        reply({ type: "done" }, 100);
      }
      terminate() {}
    }
    // The ffmpeg.wasm fallback stays real.
    window.Worker = function (url: string | URL, options?: WorkerOptions) {
      return String(url).includes("/ffmpeg/") ? new RealWorker(url, options) : new MockWorker();
    } as unknown as typeof Worker;
  });
}

test("redirects to Indonesian and switches to English", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/id$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Ubah audio/video");

  await page.getByRole("link", { name: "en", exact: true }).click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Turn audio/video");
});

test("opens the about page", async ({ page }) => {
  await page.goto("/en/about");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("How it works");
});

test("turns an uploaded file into an editable, downloadable SRT", async ({ page }) => {
  await mockWorker(page);
  await page.goto("/id");
  await page.locator('input[type="file"]').setInputFiles(FIXTURE);
  await page.getByRole("button", { name: "Buat subtitle" }).click();

  await expect(page.getByRole("heading", { name: /Edit subtitle/ })).toBeVisible();
  const text = page.getByRole("textbox", { name: "Teks" });
  await expect(text).toHaveValue("Selamat datang di Ruang Convert.");
  await text.fill("Halo dunia");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Unduh .srt" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("sample-en.srt");
  expect(readFileSync(await file.path(), "utf8")).toBe("1\n00:00:00,200 --> 00:00:02,800\nHalo dunia\n");

  // The session survives a reload.
  await page.waitForTimeout(600);
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Teks" })).toHaveValue("Halo dunia");
});

test("reports a file it cannot decode", async ({ page }) => {
  await mockWorker(page);
  await page.goto("/en");
  await page.locator('input[type="file"]').setInputFiles({
    name: "broken.mp3",
    mimeType: "audio/mpeg",
    buffer: Buffer.from("not audio"),
  });
  await page.getByRole("button", { name: "Create subtitles" }).click();
  await expect(page.getByText("cannot be read")).toBeVisible({ timeout: 60_000 });
});

test("falls back to ffmpeg.wasm for audio the browser cannot decode", async ({ page }) => {
  await mockWorker(page);
  // Makes Web Audio fail, as it does for rare codecs.
  await page.addInitScript(() => {
    AudioContext.prototype.decodeAudioData = () => Promise.reject(new Error("EncodingError"));
  });
  await page.goto("/en");
  await page.locator('input[type="file"]').setInputFiles(FIXTURE);
  await page.getByRole("button", { name: "Create subtitles" }).click();
  await expect(page.getByRole("heading", { name: /Edit subtitles/ })).toBeVisible({ timeout: 60_000 });
});

test("opens offline after the first visit", async ({ page, context }) => {
  await page.goto("/id");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(2000); // lets the loaded assets be cached
  await context.setOffline(true);

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Ubah audio/video");
  // Interactivity proves that the scripts came from the cache.
  await page.locator('input[type="file"]').setInputFiles(FIXTURE);
  await expect(page.getByText("File terpilih")).toBeVisible();
});
