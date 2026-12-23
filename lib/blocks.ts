export type Block = { type: "text"; text: string } | { type: "image"; alt: string; src: string } | { type: "table"; rows: string[][] };

const IMAGE = /!\[([^\]\n]*)\]\((https:\/\/[^\s)]+)\)/;
const cells = (line: string) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

/** Splits question text into plain text, ![alt](https://…) images and | pipe | tables. */
export function blocks(input: string): Block[] {
  const out: Block[] = [];
  let text: string[] = [];
  let table: string[][] = [];
  const flushText = () => {
    // the capture groups give [text, alt, src, text, alt, src, …]
    const parts = text.join("\n").split(new RegExp(IMAGE, "g"));
    for (let i = 0; i < parts.length; i += 3) {
      if (parts[i].trim()) out.push({ type: "text", text: parts[i].replace(/^\n+|\n+$/g, "") });
      if (i + 2 < parts.length) out.push({ type: "image", alt: parts[i + 1], src: parts[i + 2] });
    }
    text = [];
  };
  const flushTable = () => {
    if (table.length) out.push({ type: "table", rows: table.filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c))) });
    table = [];
  };
  for (const line of input.split("\n")) {
    if (/^\s*\|.*\|\s*$/.test(line)) { flushText(); table.push(cells(line)); }
    else { flushTable(); text.push(line); }
  }
  flushText();
  flushTable();
  return out;
}
