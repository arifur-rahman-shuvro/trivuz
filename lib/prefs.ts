// Look and feel choices, kept on this device only.
export const ACCENTS = [["violet", "Violet"], ["blue", "Blue"], ["green", "Green"], ["orange", "Orange"], ["pink", "Pink"]] as const;
export const SIZES = [["", "Normal"], ["large", "Large"], ["larger", "Larger"]] as const;

export function read(key: string, fallback = "") {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
}
export function write(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch {}
  if (key === "accent" || key === "textSize") document.documentElement.dataset[key] = value;
}
