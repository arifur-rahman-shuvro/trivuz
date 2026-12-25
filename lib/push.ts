import { clearOffline, sync } from "./offline";
import { rpc, supabase } from "./supabase";

export const pushSupported = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

export function toKey(base64url: string) {
  const b = atob(base64url.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

const current = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() ?? null;

export const pushEnabled = async () => pushSupported() && Notification.permission === "granted" && !!(await current());

export async function enablePush() {
  if ((await Notification.requestPermission()) !== "granted") throw new Error("Notifications are blocked. Allow them for this site in your browser settings.");
  const key = await rpc<string | null>("push_public_key");
  if (!key) throw new Error("Push is not ready yet. Try again later.");
  await navigator.serviceWorker.register("/sw.js");
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(key) }));
  const json = sub.toJSON();
  await rpc("save_push", { p_endpoint: sub.endpoint, p_p256dh: json.keys?.p256dh, p_auth: json.keys?.auth });
}

export async function disablePush() {
  if (!pushSupported()) return;
  const sub = await current();
  if (!sub) return;
  await rpc("drop_push", { p_endpoint: sub.endpoint }).catch(() => {});
  await sub.unsubscribe();
}

/** Signing out also stops this device getting the account's notifications. */
export async function signOut(options?: { scope: "local" }) {
  try { localStorage.removeItem("notes"); } catch {}
  // Never let a push problem keep someone signed in.
  await Promise.race([Promise.allSettled([disablePush(), sync()]), new Promise((done) => setTimeout(done, 3000))]);
  await clearOffline().catch(() => {});
  return supabase.auth.signOut(options);
}
