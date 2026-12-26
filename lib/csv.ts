/** Reads comma- or tab-separated text (a CSV file, or cells copied from a spreadsheet) with "quoted" fields. */
export function parseTable(text: string): string[][] {
  const delimiter = text.split("\n", 1)[0].includes("\t") ? "\t" : ",";
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === delimiter) { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (quoted) throw new Error('A quote (") is opened but never closed.');
  row.push(cell);
  rows.push(row);
  return rows.filter((r) => r.some((x) => x.trim()));
}

const letters = ["a", "b", "c", "d", "e", "f"];
const FIELDS = ["question", "answer", "explanation", "difficulty", "board", "year", "source", "stimulus", "group", "subtopic", "suggested_time_limit_seconds"];

export const looksLikeTable = (text: string) => /^"?question"?[,\t]/i.test(text.trim());

/** Turns a table with a header row (question, A, B, C, D, answer, …) into question objects. */
export function tableQuestions(text: string) {
  const [head, ...rows] = parseTable(text.trim());
  const names = head.map((h) => h.trim().toLowerCase());
  const missing = ["question", "a", "b", "c", "d", "answer"].filter((n) => !names.includes(n));
  if (missing.length) throw new Error("The first row is missing these columns: " + missing.join(", "));
  if (!rows.length) throw new Error("There are no question rows under the header.");
  return rows.map((r) => {
    const get = (name: string) => (r[names.indexOf(name)] ?? "").trim();
    const item: Record<string, unknown> = {};
    for (const f of FIELDS) if (get(f)) item[f] = get(f);
    item.options = letters.map(get).filter(Boolean);
    // statements sit in one cell, separated by |
    if (get("statements")) item.statements = get("statements").split("|").map((s) => s.trim()).filter(Boolean);
    if (get("steps")) item.steps = get("steps").split("|").map((s) => s.trim()).filter(Boolean);
    return item;
  });
}
