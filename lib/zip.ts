/** A small zip reader built on what the browser already has. */
export type Entry = { size: number; read: (limit?: number) => Promise<Uint8Array<ArrayBuffer>> };

export function unzip(buffer: ArrayBuffer): Map<string, Entry> {
  const view = new DataView(buffer), bytes = new Uint8Array(buffer);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("This is not a ZIP file.");
  const files = new Map<string, Entry>();
  let at = view.getUint32(end + 16, true);
  for (let n = view.getUint16(end + 10, true); n > 0; n--) {
    if (at + 46 > bytes.length || view.getUint32(at, true) !== 0x02014b50) throw new Error("The ZIP file is damaged.");
    const method = view.getUint16(at + 10, true), packed = view.getUint32(at + 20, true), size = view.getUint32(at + 24, true), local = view.getUint32(at + 42, true);
    const nameLength = view.getUint16(at + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    if (files.has(name)) throw new Error(`The ZIP has "${name}" twice.`);
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const data = bytes.slice(start, start + packed);
    files.set(name, {
      size,
      // The limit is enforced while unpacking, so a file that lies about its size cannot fill the memory.
      async read(limit = 50 * 1024 * 1024) {
        if (method === 0) {
          if (data.length > limit) throw new Error(`"${name}" is too large.`);
          return data;
        }
        if (method !== 8) throw new Error(`"${name}" uses a compression this app cannot open.`);
        const parts: Uint8Array[] = [];
        let total = 0;
        const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
        for (let part = await reader.read(); !part.done; part = await reader.read()) {
          total += part.value.length;
          if (total > limit) { await reader.cancel(); throw new Error(`"${name}" is too large.`); }
          parts.push(part.value);
        }
        const out = new Uint8Array(total);
        parts.reduce((offset, part) => (out.set(part, offset), offset + part.length), 0);
        return out;
      },
    });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return files;
}
