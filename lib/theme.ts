export type Theme = "light" | "dark";

const BAR = { light: "#5b46d9", dark: "#080a26" };

/** The colour of the phone's status bar. Next writes its own again on every page, so this is repeated. */
export function paintBar(theme: Theme) {
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BAR[theme]);
}

/** Switches at once and remembers the choice on this device. */
export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  paintBar(theme);
  try { localStorage.setItem("theme", theme); } catch {}
}
