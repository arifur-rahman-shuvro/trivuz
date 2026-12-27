import { test } from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { failed, readPackage, sniff, toPayload } from "../lib/package.ts";
import { aiPrompt } from "../lib/prompt.ts";

/** A minimal zip, deflated, with the sizes the reader uses. */
function zip(files: [string, Buffer | string][]) {
  const locals: Buffer[] = [], central: Buffer[] = [];
  let at = 0;
  for (const [name, content] of files) {
    const n = Buffer.from(name), raw = Buffer.from(content), data = deflateRawSync(raw);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt16LE(n.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(8, 10); entry.writeUInt32LE(data.length, 20); entry.writeUInt32LE(raw.length, 24);
    entry.writeUInt16LE(n.length, 28); entry.writeUInt32LE(at, 42);
    locals.push(local, n, data); central.push(entry, n);
    at += 30 + n.length + data.length;
  }
  const dir = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  return new Uint8Array(Buffer.concat([...locals, dir, end])).buffer;
}

const webp = Buffer.from("RIFF0000WEBPpicture");
const question = { import_id: "Q1", question: "What is X?", options: ["a", "b"], answer: "B", explanation: "Because." };
const json = (questions: object[], more = {}) => JSON.stringify({ schema_version: "1.0", package_id: "P1", blocks: [{ level: "HSC", subject: "S", chapter: "C", topic: "T", questions }], ...more });
const manifest = (assets: object[], id = "P1") => JSON.stringify({ schema_version: "1.0", package_id: id, assets });
const asset = { asset_id: "A1", file: "images/1.webp" };

test("puts each picture inside its field and drops package-only fields", async () => {
  const q = { ...question, review_flags: ["check crop"], media: [{ asset_id: "A1", role: "option", option: "b" }, { asset_id: "A1", caption: "Fig [1]" }] };
  const pkg = await readPackage(json([q]), zip([["manifest.json", manifest([asset])], ["images/1.webp", webp]]));
  assert.equal(pkg.errors.length, 0);
  assert.equal(failed(pkg.items[0]), false);
  assert.match(pkg.items[0].issues[0].message, /check crop/);
  const { payload, pictures } = toPayload(pkg, new Set(), (a) => `https://x/${a.hash.slice(0, 4)}.webp`);
  const out = payload[0].questions[0] as { question: string; options: string[] };
  assert.match(out.question, /^What is X\?\n!\[Fig {2}1 \]\(https:\/\/x\/[0-9a-f]{4}\.webp\)$/);
  assert.match(out.options[1], /^b\n!\[figure\]/);
  assert.equal("media" in out || "import_id" in out || "review_flags" in out, false);
  assert.equal(pictures.length, 1);
});

test("flags a missing picture on its question, and lists unused ones", async () => {
  const pkg = await readPackage(json([{ ...question, media: [{ asset_id: "A2" }] }, { ...question, import_id: "Q2" }]),
    zip([["manifest.json", manifest([asset, { asset_id: "A2", file: "images/2.webp" }])], ["images/1.webp", webp]]));
  assert.equal(failed(pkg.items[0]), true);
  assert.equal(failed(pkg.items[1]), false);
  assert.equal(pkg.unused.length, 1);
  assert.equal(toPayload(pkg, new Set([1]), () => "").payload[0].questions.length, 1);
});

test("refuses unsafe or mismatched packages", async () => {
  await assert.rejects(readPackage(json([question]), zip([["manifest.json", manifest([])], ["../evil.webp", webp]])), /may hold only/);
  await assert.rejects(readPackage(json([question]), zip([["manifest.json", manifest([], "P2")]])), /different packages/);
  await assert.rejects(readPackage(json([question]), zip([["images/1.webp", webp]])), /manifest\.json is missing/);
  await assert.rejects(readPackage(json([question]), new ArrayBuffer(40)), /not a ZIP/);
  await assert.rejects(readPackage("{", zip([["manifest.json", manifest([])]])), /not valid JSON/);
  const pkg = await readPackage(json([question, question]), zip([["manifest.json", manifest([asset])], ["images/1.webp", "not a picture"]]));
  assert.match(pkg.items[1].issues[0].message, /used twice/);
  assert.equal(sniff(Buffer.from("<svg></svg>")), null);
});

test("the copy-paste prompt's own examples pass the importer", async () => {
  const p = aiPrompt({ exam: "HSC", subject: "", paper: "", chapter: "", topic: "" }, []);
  const examples = p.match(/^\{\n {2}"schema_version"[\s\S]*?^\}/gm)!;
  assert.equal(examples.length, 2);
  const pkg = await readPackage(examples[0], zip([["manifest.json", examples[1]], ["images/1.webp", webp]]));
  assert.equal(pkg.errors.length, 0);
  assert.equal(pkg.items.some(failed), false);
});
