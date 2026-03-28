const CACHE_NAME = "budget-tracker-v1";
const ASSETS = [
  "./HTML/index.html",
  "./CSS/index.css",
  "./JS/index.js",
  "./manifest.json",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)),
  );
});

self.addEventListener("fetch", (event) => {
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (event.request.url.includes("/api/budget")) {
          const clonedRes = res.clone();
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(event.request, clonedRes));
        }
        return res;
      })
      .catch(() => caches.match(event.request)),
  );
});
