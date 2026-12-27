"use client";

import { useEffect } from "react";

export function ServiceWorker() {
  useEffect(() => {
    // Only in production: a cache would get in the way of hot reloading.
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js").then(async () => {
      await navigator.serviceWorker.ready;
      // Files loaded before the worker took control are not cached yet; fetch them once more.
      const cache = await caches.open("ruang-convert-v2");
      const assets = performance
        .getEntriesByType("resource")
        .map((entry) => entry.name)
        .filter((name) => name.startsWith(`${location.origin}/_next/static/`));
      await Promise.allSettled(assets.map((asset) => cache.add(asset)));
    });
  }, []);
  return null;
}
