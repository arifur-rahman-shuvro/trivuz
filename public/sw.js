// Makes the app installable, keeps the offline practice page on the device and handles push.
// Account data is never cached here; downloaded questions live in the browser database.
const CACHE = "trivuz-shell-v2";
const IMAGES = "trivuz-images";

/** Saves the offline page with every file it needs, and drops files of older releases. */
async function precache() {
  const cache = await caches.open(CACHE);
  const page = await fetch("/offline", { cache: "no-cache" });
  if (!page.ok) throw new Error("offline page missing");
  const html = await page.clone().text();
  const wanted = new Set(html.match(/\/_next\/static\/[^"'\\\s)]+/g) || []);
  for (const css of [...wanted].filter((u) => u.endsWith(".css"))) {
    const text = await (await fetch(css)).text();
    // Maths fonts, so formulas look right with no network.
    for (const [, url] of text.matchAll(/url\(["']?([^"')]+KaTeX[^"')]+\.woff2)/g)) wanted.add(new URL(url, new URL(css, self.location.origin)).pathname);
  }
  for (const url of wanted) if (!(await cache.match(url))) await cache.add(url);
  await cache.addAll(["/offline.html", "/icon-192.png"]);
  await cache.put("/offline", page);
  for (const request of await cache.keys()) {
    const path = new URL(request.url).pathname;
    if (path.startsWith("/_next/static/") && !wanted.has(path)) await cache.delete(request);
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("message", (event) => {
  if (event.data === "refresh") event.waitUntil(precache().catch(() => {}));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE && key !== IMAGES) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () => {
      const saved = await caches.match("/offline");
      if (!saved) return caches.match("/offline.html");
      return url.pathname === "/offline" ? saved : Response.redirect("/offline");
    }));
  } else if (url.pathname.startsWith("/_next/static/") || url.pathname === "/icon-192.png" || request.destination === "image") {
    event.respondWith(caches.match(request, { ignoreVary: true }).then((hit) => hit || fetch(request)));
  }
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

