/**
 * The question package contract: TRIVUZ-Questions.json + TRIVUZ-Assets.zip.
 * The copy-paste AI prompt (lib/prompt.ts) describes exactly this, so change both together.
 * Pictures become ![caption](url) lines inside the question's own text, so they are versioned with it
 * and every screen and the offline pack already show them.
 */
import { unzip } from "./zip.ts";

export const SCHEMA_VERSION = "1.0";
export const ROLES = ["stimulus", "question", "option", "explanation"] as const;
export const LIMITS = { zip: 100 * 1024 * 1024, json: 5 * 1024 * 1024, image: 5 * 1024 * 1024, images: 300, unpacked: 150 * 1024 * 1024 };

export type Asset = { id: string; file: string; bytes: Uint8Array<ArrayBuffer>; type: "image/webp" | "image/png" | "image/jpeg"; hash: string };
export type Issue = { level: "error" | "warning"; message: string };
export type Item = { n: number; question: Record<string, unknown>; block: Record<string, unknown>; assets: { asset: Asset; role: string; option: string; caption: string }[]; issues: Issue[] };
export type Package = { id: string; items: Item[]; assets: Asset[]; unused: Asset[]; errors: string[]; warnings: string[] };

export async function sha256(data: Uint8Array<ArrayBuffer> | string) {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** The real type, from the first bytes. The file name and the manifest are not trusted. */
export function sniff(b: Uint8Array): Asset["type"] | null {
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  const text = (from: number) => String.fromCharCode(...b.subarray(from, from + 4));
  return text(0) === "RIFF" && text(8) === "WEBP" ? "image/webp" : null;
}

const object = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const str = (x: unknown) => (typeof x === "string" ? x.trim() : "");
function parse(text: string, name: string): Record<string, unknown> {
  let data: unknown;
  try { data = JSON.parse(text.replace(/^\uFEFF/, "")); } catch (e) { throw new Error(`${name} is not valid JSON: ${(e as Error).message}`); }
  if (!object(data)) throw new Error(`${name} must be a JSON object.`);
  if (data.schema_version !== SCHEMA_VERSION) throw new Error(`${name} must have "schema_version": "${SCHEMA_VERSION}". Copy the newest AI prompt and run it again.`);
  return data;
}

/** Reads both files. Throws when the package as a whole cannot be trusted; per-question problems are listed. */
export async function readPackage(json: string, zip: ArrayBuffer): Promise<Package> {
  if (json.length > LIMITS.json) throw new Error("The JSON file is over 5 MB. Split the package.");
  if (zip.byteLength > LIMITS.zip) throw new Error("The ZIP file is over 100 MB. Split the package.");
  const data = parse(json, "The JSON file");
  const entries = unzip(zip);
  let total = 0;
  for (const [name, entry] of entries) {
    if (name.endsWith("/") && !entry.size) { entries.delete(name); continue; }
    if (name !== "manifest.json" && !/^images\/[^/\\]+\.(webp|png|jpe?g)$/i.test(name)) throw new Error(`The ZIP may hold only manifest.json and images/…, but it has "${name}".`);
    total += entry.size;
  }
  if (total > LIMITS.unpacked) throw new Error("The pictures are too large when unpacked. Split the package.");
  if (entries.size - 1 > LIMITS.images) throw new Error(`A package can hold at most ${LIMITS.images} pictures.`);
  const manifestEntry = entries.get("manifest.json");
  if (!manifestEntry) throw new Error("manifest.json is missing from the ZIP.");
  const manifest = parse(new TextDecoder().decode(await manifestEntry.read(1024 * 1024)), "manifest.json");
  const id = str(data.package_id);
  if (!id || id.length > 80) throw new Error('The JSON file needs a "package_id" (80 characters at most).');
  if (str(manifest.package_id) !== id) throw new Error(`The two files are from different packages: "${id}" and "${str(manifest.package_id)}".`);

  const errors: string[] = [], warnings: string[] = [];
  const assets = new Map<string, Asset>(), files = new Set<string>(), broken = new Map<string, string>(), hashes = new Map<string, string>();
  let unpacked = 0;
  for (const a of Array.isArray(manifest.assets) ? manifest.assets : []) {
    const assetId = object(a) ? str(a.asset_id) : "", file = object(a) ? str(a.file) : "";
    if (!assetId || !file) { errors.push('Every manifest asset needs "asset_id" and "file".'); continue; }
    if (assets.has(assetId) || broken.has(assetId)) { errors.push(`The asset ID "${assetId}" is used twice.`); continue; }
    if (files.has(file)) { errors.push(`The manifest lists "${file}" twice.`); continue; }
    files.add(file);
    const entry = entries.get(file);
    if (!entry) { broken.set(assetId, `The picture "${file}" is not in the ZIP.`); continue; }
    try {
      const bytes = await entry.read(LIMITS.image);
      unpacked += bytes.length;
      if (unpacked > LIMITS.unpacked) throw new Error("The pictures are too large when unpacked.");
      const type = sniff(bytes);
      if (!type) { broken.set(assetId, `"${file}" is not a WebP, PNG or JPG picture.`); continue; }
      const hash = await sha256(bytes);
      if (hashes.has(hash)) warnings.push(`"${file}" is the same picture as "${hashes.get(hash)}". It is stored once.`);
      else hashes.set(hash, file);
      assets.set(assetId, { id: assetId, file, bytes, type, hash });
    } catch (e) {
      broken.set(assetId, (e as Error).message);
    }
  }
  for (const name of entries.keys()) if (name !== "manifest.json" && !files.has(name)) warnings.push(`"${name}" is in the ZIP but not in the manifest. It is ignored.`);

  const items: Item[] = [], used = new Set<string>(), importIds = new Set<string>();
  const blocks = Array.isArray(data.blocks) ? data.blocks : [];
  for (const b of blocks) {
    if (!object(b) || !Array.isArray(b.questions)) { errors.push('Every block needs a "questions" list.'); continue; }
    for (const q of b.questions) {
      const item: Item = { n: items.length + 1, question: object(q) ? q : {}, block: b, assets: [], issues: [] };
      items.push(item);
      const problem = (message: string, level: Issue["level"] = "error") => item.issues.push({ level, message });
      if (!object(q)) { problem("This is not a question object."); continue; }
      const importId = str(q.import_id);
      if (importId && importIds.has(importId)) problem(`"import_id" ${importId} is used twice.`);
      importIds.add(importId);
      const options = Array.isArray(q.options) ? q.options : [];
      if (!str(q.question)) problem("The question text is empty.");
      if (options.length < 2 || options.length > 6 || !options.every((o) => str(o))) problem("It needs 2 to 6 filled options.");
      if (!(/^[A-F]$/i.test(str(q.answer)) && "ABCDEF".indexOf(str(q.answer).toUpperCase()) < options.length)) problem("The answer does not match an option.");
      if (!str(b.topic) && !str(q.topic)) problem("No topic is given.");
      if (!str(q.explanation)) problem("No explanation.", "warning");
      for (const flag of Array.isArray(q.review_flags) ? q.review_flags : []) if (str(flag)) problem(`The AI asks you to check: ${str(flag)}`, "warning");
      if ([q.question, q.stimulus, q.explanation, ...options].some((t) => str(t).includes("!["))) problem('Write pictures in "media", not inside the text.');
      const media = Array.isArray(q.media) ? [...q.media] : [];
      media.sort((x, y) => Number((x as { order?: number })?.order ?? 0) - Number((y as { order?: number })?.order ?? 0));
      for (const m of media) {
        const assetId = object(m) ? str(m.asset_id) : "";
        const role = (object(m) && str(m.role)) || "question";
        const option = object(m) ? str(m.option).toUpperCase() : "";
        if (!object(m) || !assetId) { problem('A "media" entry has no "asset_id".'); continue; }
        const asset = assets.get(assetId);
        used.add(assetId);
        if (!asset) { problem(broken.get(assetId) ?? `There is no picture "${assetId}" in the manifest.`); continue; }
        if (!(ROLES as readonly string[]).includes(role)) { problem(`Unknown picture role "${role}".`); continue; }
        if (role === "option" && !(/^[A-F]$/.test(option) && "ABCDEF".indexOf(option) < options.length)) { problem('An option picture needs "option": "A" to "F".'); continue; }
        item.assets.push({ asset, role, option, caption: str(m.caption).replace(/[\][\n]/g, " ").slice(0, 200) });
      }
    }
  }
  if (!items.length) errors.push('The JSON file has no questions in "blocks".');
  if (items.length > 500) errors.push("A package can hold at most 500 questions.");
  const unused = [...assets.values()].filter((a) => !used.has(a.id));
  for (const a of unused) warnings.push(`No question uses "${a.file}". It is not uploaded.`);
  return { id, items, assets: [...assets.values()], unused, errors, warnings };
}

export const failed = (item: Item) => item.issues.some((i) => i.level === "error");

/**
 * The payload the server imports, without the skipped questions. `url` gives each picture's permanent address,
 * which depends only on its content, so the check and the import send the same text.
 */
export function toPayload(pkg: Package, skip: Set<number>, url: (a: Asset) => string) {
  const blocks = new Map<Record<string, unknown>, Record<string, unknown>[]>();
  const used = new Map<string, Asset>();
  const numbers = new Map<Record<string, unknown>, number[]>();
  for (const item of pkg.items) {
    if (skip.has(item.n)) continue;
    const { media: _media, import_id: _id, review_flags: _flags, ...q } = item.question;
    const options = Array.isArray(q.options) ? q.options.map(String) : [];
    for (const { asset, role, option, caption } of item.assets) {
      used.set(asset.hash, asset);
      const line = `![${caption || "figure"}](${url(asset)})`;
      const add = (text: unknown) => [str(text), line].filter(Boolean).join("\n");
      if (role === "option") { const i = "ABCDEF".indexOf(option); options[i] = add(options[i]); }
      else q[role] = add(q[role]);
    }
    blocks.set(item.block, [...(blocks.get(item.block) ?? []), { ...q, options }]);
    numbers.set(item.block, [...(numbers.get(item.block) ?? []), item.n]);
  }
  return { payload: [...blocks].map(([block, questions]) => ({ ...block, questions })), pictures: [...used.values()], order: [...blocks.keys()].map((b) => numbers.get(b)!) };
}
