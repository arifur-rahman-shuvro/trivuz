// Only shows notifications and opens the right page; it caches nothing.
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

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
