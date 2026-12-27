// Reads the first sheet of an .xlsx file into tab-separated text, using only what the browser already has.
// An .xlsx file is a zip of XML files: the sheet, plus a list of the texts its cells point to.
import { unzip } from "./zip.ts";

const decode = (s: string) => s.replace(/&(lt|gt|quot|apos|amp|#\d+|#x[\da-f]+);/gi, (_, e: string) =>
  e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ({ lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" })[e.toLowerCase() as "lt"]);
/** All the text runs inside one cell or shared string. */
const textOf = (xml: string) => decode([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(""));

/** "B3" → 1 */
const column = (ref: string) => [...ref.replace(/\d/g, "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

export function sheetToTable(sheet: string, shared: string[]) {
  return [...sheet.matchAll(/<row[\s>][\s\S]*?<\/row>/g)].map(([row]) => {
    const cells: string[] = [];
    for (const [, attributes, inner = ""] of row.matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = /r="([A-Z]+\d+)"/.exec(attributes)?.[1];
      const type = /t="(\w+)"/.exec(attributes)?.[1];
      const value = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1] ?? "";
      const text = type === "s" ? shared[Number(value)] ?? "" : type === "inlineStr" ? textOf(inner) : decode(value);
      cells[ref ? column(ref) : cells.length] = /[\t\n\r"]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    }
    return Array.from(cells, (c) => c ?? "").join("\t");
  }).filter((line) => line.trim()).join("\n");
}

export async function xlsxToTable(buffer: ArrayBuffer) {
  let entries;
  try { entries = unzip(buffer); } catch { throw new Error("This is not an Excel (.xlsx) file."); }
  const files = new Map([...entries].map(([name, e]) => [name, async () => new TextDecoder().decode(await e.read())]));
  const sheetName = [...files.keys()].filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a, b) => a.localeCompare(b, "en", { numeric: true }))[0];
  if (!sheetName) throw new Error("No sheet was found in this file.");
  const list = files.get("xl/sharedStrings.xml");
  const shared = list ? [...(await list()).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1].replace(/<rPh[\s\S]*?<\/rPh>/g, ""))) : [];
  return sheetToTable(await files.get(sheetName)!(), shared);
}
