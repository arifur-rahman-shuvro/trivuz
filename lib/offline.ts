import { rpc, supabase } from "./supabase";
import { images, type OfflineQuestion, type Pack, type Queued } from "./offlinePack";

const IMAGES = "trivuz-images";

/** One small key-value store in the browser's database. */
function store<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("trivuz", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("kv");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("kv", mode);
      const request = run(tx.objectStore("kv"));
      tx.oncomplete = () => { db.close(); resolve(request.result as T); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    };
  });
}
const get = <T>(key: string) => store<T | undefined>("readonly", (s) => s.get(key));
const put = (key: string, value: unknown) => store<void>("readwrite", (s) => s.put(value, key));

const changed = () => window.dispatchEvent(new Event("offlinechange"));

export const getPack = () => get<Pack>("pack");
/** Each answer is its own entry, so two tabs never overwrite each other. */
export const queued = () => store<Queued[]>("readonly", (s) => s.getAll(IDBKeyRange.bound("q:", "q:\uffff")));

export async function download() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Log in first");
  const got = await rpc<{ at: string; questions: OfflineQuestion[] }>("offline_pack", { p_limit: 150 });
  await put("pack", { user: data.session.user.id, at: got.at, questions: got.questions, answers: {} } satisfies Pack);
  // Pictures are extra: a failed one only shows as missing.
  if ("caches" in window) {
    await caches.delete(IMAGES);
    const cache = await caches.open(IMAGES);
    await Promise.allSettled(images(got.questions).map((url) => cache.add(url)));
  }
  changed();
}

export async function answerOffline(version: string, selected: number, seconds: number) {
  const pack = await getPack();
  if (!pack || pack.answers[version] !== undefined) return;
  const item: Queued = { id: crypto.randomUUID(), user: pack.user, version_id: version, selected, seconds, at: new Date().toISOString() };
  await put(`q:${item.id}`, item);
  await put("pack", { ...pack, answers: { ...pack.answers, [version]: selected } });
  changed();
}

let running: Promise<number> | null = null;
/** Sends waiting answers. Safe to call at any time; returns how many are still waiting. */
export function sync(): Promise<number> {
  running ??= (async () => {
    const all = await queued();
    if (!all.length || !navigator.onLine) return all.length;
    const { data } = await supabase.auth.getSession();
    const mine = all.filter((q) => q.user === data.session?.user.id).slice(0, 200);
    if (!mine.length) return all.length;
    // The server ignores ids it already has, so a lost reply only means sending again.
    await rpc("sync_offline", { p_items: mine });
    for (const q of mine) await store<void>("readwrite", (s) => s.delete(`q:${q.id}`));
    changed();
    return all.length - mine.length;
  })().finally(() => { running = null; });
  return running;
}

/** Removes downloaded questions and unsent answers from this device. */
export async function clearOffline() {
  await store<void>("readwrite", (s) => s.clear());
  if ("caches" in window) await caches.delete(IMAGES);
}
