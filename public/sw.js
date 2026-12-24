// Makes the app installable, shows an offline screen and handles push.
// Pages and data are never cached, so nothing can go stale or leak between accounts.
const CACHE = "trivuz-shell-v1";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(["/offline.html", "/icon-192.png"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.mode === "navigate") event.respondWith(fetch(request).catch(() => caches.match("/offline.html")));
  else if (new URL(request.url).pathname === "/icon-192.png") event.respondWith(caches.match(request).then((hit) => hit || fetch(request)));
});

self.addEventListener("push", (event) => {
  let n = {};
  try { n = event.data.json(); } catch {}
  event.waitUntil(self.registration.showNotification(n.title || "ত্রিভুজ", { body: n.body || "", icon: "/icon-192.png", data: { href: n.href || "/inbox" } }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  let url = new URL(event.notification.data?.href || "/", self.location.origin);
  if (url.origin !== self.location.origin) url = new URL("/", self.location.origin);
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: "window" });
    if (!open) return self.clients.openWindow(url.href);
    await open.focus();
    return open.navigate(url.href).catch(() => self.clients.openWindow(url.href));
  })());
});

