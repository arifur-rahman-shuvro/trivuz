// Builds app/dark.generated.css from the Light styles: same selectors and layout, night colours.
// Run `npm run theme` after changing colours in any app/*.css file. Hand-tuned rules live in app/dark.css.
import { readFileSync, writeFileSync } from "node:fs";
import postcss from "postcss";

const FILES = ["globals", "look", "home", "practice", "compete", "progress", "exam", "revise", "three", "quests", "play", "myspace", "public"];
const OUT = "app/dark.generated.css";
const SKY = { "/practice/bg-top.webp": "/dark/sky-top.webp", "/practice/bg-bottom.webp": "/dark/sky-bottom.webp", "/home/bg-top.webp": "/dark/home-top.webp", "/revise/bg.webp": "/dark/revise.webp", "/compete/hero.webp": "/dark/compete.webp", "/brand/sky-mobile.webp": "/dark/brand-sky-mobile.webp", "/brand/sky-desktop.webp": "/dark/brand-sky-desktop.webp", "/brand/auth-panel-bg.webp": "/dark/brand-panel.webp" };
const LIGHT = ':root[data-theme="light"]';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
function hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, clamp(s), l];
}
const out = (h, s, l, a) => `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%${a < 1 ? ` / ${+a.toFixed(2)}` : ""})`;
const bluish = (h, s) => s < 0.12 || (h >= 190 && h <= 246);

/** One colour, by what it paints. Returns null to keep it. */
export function night(r, g, b, a, role) {
  if (a === 0) return null;
  const [h, s, l] = hsl(r, g, b);
  if (role === "fg") {
    if (l >= 0.55) return null;
    if (s > 0.6 && l >= 0.3) return out(h, 0.95, 0.78, a);
    if (l < 0.3) return out(s > 0.1 ? h : 232, Math.min(s, 0.55), 0.95, a);
    return out(s > 0.1 ? h : 232, Math.min(s, 0.45), 0.77, a);
  }
  if (role === "line") {
    if (l > 0.6) return out(235, 0.75, 0.66, a * 0.3);
    if (l < 0.32) return out(232, 0.5, 0.7, a);
    return null;
  }
  if (role === "shadow") {
    if (l > 0.72) return out(235, 0.8, 0.8, a * 0.16);
    if (s > 0.6 && l > 0.35) return null;
    return out(240, 0.8, 0.03, clamp(a * 1.8, 0, 0.6));
  }
  // Surfaces.
  if (l > 0.93 && s >= 0 && a <= 0.4) return out(232, 0.8, 0.85, a * 0.3);
  if (l > 0.72) {
    if (!bluish(h, s) && s > 0.3) return out(h, 0.5, 0.17 + (1 - l) * 0.15, a);
    if (a < 0.4) return null;
    return out(233, 0.62, 0.12 + Math.min(0.3, 1 - l) * 0.22, a);
  }
  if (l > 0.42 && s < 0.3) return out(232, 0.4, 0.3, a);
  return null;
}

const HEX = /#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi;
const RGB = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[/,]\s*([\d.]+%?))?\s*\)/gi;
const NAMED = /(?<![-\w/.])(white|black)(?![-\w.])/gi;

export function recolour(value, role) {
  // Addresses (including the drawn SVG patterns) are not colours.
  return value.split(/(url\((?:"[^"]*"|'[^']*'|[^)]*)\))/g).map((part, i) => {
    if (i % 2) return SKY[part.slice(4, -1).replace(/["']/g, "")] ? `url(${SKY[part.slice(4, -1).replace(/["']/g, "")]})` : part;
    return part
      .replace(HEX, (m, x) => {
        const f = x.length < 5 ? [...x].map((c) => c + c).join("") : x;
        const n = [0, 2, 4].map((k) => parseInt(f.slice(k, k + 2), 16));
        return night(...n, f.length === 8 ? parseInt(f.slice(6), 16) / 255 : 1, role) ?? m;
      })
      .replace(RGB, (m, r, g, b, a) => night(+r, +g, +b, a === undefined ? 1 : a.endsWith("%") ? parseFloat(a) / 100 : +a, role) ?? m)
      .replace(NAMED, (m) => { const v = m.toLowerCase() === "white" ? 255 : 0; return night(v, v, v, 1, role) ?? m; });
  }).join("");
}

export function roleOf(prop) {
  if (/^(color|-webkit-text-fill-color|caret-color|fill|stroke|text-decoration-color|accent-color)$/.test(prop)) return "fg";
  if (/^--(text|muted|mut|navy|vio|accent|ink|x-violet)|^--[\w-]*(text|ink|fg)$/.test(prop)) return "fg";
  if (/^(border|outline|column-rule)/.test(prop) && !/radius|width|style|spacing|collapse|offset/.test(prop)) return "line";
  if (/^--[\w-]*(line|edge|border)/.test(prop)) return "line";
  if (/shadow$|^filter$/.test(prop)) return "shadow";
  if (/^(background|--)/.test(prop)) return "bg";
  return null;
}

// Theme tokens, accent choices and the admin colour already have their own dark values.
const SKIP = /data-accent|data-space="admin"\]$|\.swatch|data-theme="dark"|data-theme="amoled"|^:root$/;

function selector(s, scoped) {
  if (scoped) return s.replace(LIGHT, ':root:root:root[data-theme="dark"]');
  if (s.startsWith(":root[data-theme]")) return s.replace(":root[data-theme]", ':root:root:root[data-theme="dark"]');
  if (s.startsWith(":root")) return s.replace(":root", ':root[data-theme="dark"]');
  return `:root[data-theme="dark"] ${s}`;
}

export function build(read = (f) => readFileSync(f, "utf8")) {
  const result = postcss.root();
  for (const name of FILES) {
    const walk = (from, to) => from.each((node) => {
      if (node.type === "atrule") {
        if (!/^(media|supports|container)$/.test(node.name) || /print/.test(node.params)) return;
        const copy = node.clone({ nodes: [] });
        walk(node, copy);
        if (copy.nodes.length) to.append(copy);
        return;
      }
      if (node.type !== "rule") return;
      const all = node.selectors.filter((s) => !SKIP.test(s.trim()) && !s.includes(':not([data-theme="light"])'));
      for (const scoped of [true, false]) {
        const picked = all.map((s) => s.trim()).filter((s) => s.includes(LIGHT) === scoped);
        if (!picked.length) continue;
        // Every colour declaration is repeated, changed or not, so the order of the cascade stays as it was.
        // Light-only rules are repeated whole, because their layout is needed at night too.
        const decls = node.nodes.filter((d) => d.type === "decl" && (scoped || roleOf(d.prop))).map((d) => {
          const role = roleOf(d.prop);
          return d.clone({ value: role ? recolour(d.value, role) : d.value });
        });
        if (decls.length) to.append(postcss.rule({ selectors: picked.map((s) => selector(s, scoped)), nodes: decls }));
      }
    });
    walk(postcss.parse(read(`app/${name}.css`)), result);
  }
  return `/* Generated by scripts/dark-theme.mjs from the Light styles. Do not edit; run \`npm run theme\`. */\n${result.toString()}\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) writeFileSync(OUT, build());
