const CACHE_NAME = "moneywise-shell-v1";
const APP_FILES = [
  "./index.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png"
];
const CHART_URL = "https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js";

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_FILES);
    const controller = new AbortController();
    const chartTimeout = setTimeout(() => controller.abort(), 4000);
    try {
      const chartResponse = await fetch(CHART_URL, {
        mode: "cors",
        signal: controller.signal
      });
      if (chartResponse.ok) await cache.put(CHART_URL, chartResponse);
    } catch (error) {
      console.info("MoneyWise optional chart asset was not cached during install.", error);
    } finally {
      clearTimeout(chartTimeout);
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter(name => name.startsWith("moneywise-shell-") && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const requestUrl = new URL(request.url);

  if (request.url === CHART_URL) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(CHART_URL);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(CHART_URL, response.clone());
        return response;
      } catch (error) {
        return Response.error();
      }
    })());
    return;
  }

  if (requestUrl.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put("./index.html", response.clone());
        return response;
      } catch (error) {
        return (await cache.match("./index.html")) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  })());
});
