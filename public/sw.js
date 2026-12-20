
const CACHE_NAME = "fieldmate-lite-v1";

const APP_FILES = [
  "/",
  "/manifest.webmanifest"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(APP_FILES);
    })
  );

  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );

  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Never cache Firebase, API or private customer data.
  if (
    url.origin !== self.location.origin ||
    url.pathname.includes("/api/") ||
    url.pathname.includes("firestore")
  ) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match("/"))
    );
  }
});

self.addEventListener("push", (event) => {
  let data = {
    title: "FieldMate Lite",
    body: "You have a new reminder.",
    url: "/"
  };

  if (event.data) {
    try {
      data = { ...data, ...event.data.json() };
    } catch {
      data.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(data.title || "FieldMate Lite", {
      body: data.body || "You have a new reminder.",
      icon: "/assets/app-logo.png",
      badge: "/assets/app-logo.png",
      data: { url: data.url || "/" },
      tag: data.tag || "fieldmate-reminder"
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  event.waitUntil(
    clients.openWindow(event.notification.data?.url || "/")
  );
});
