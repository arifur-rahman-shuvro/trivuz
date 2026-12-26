// One stroke style for every icon (24px grid, 1.8 stroke), so nothing depends on the phone's emoji font.
const P = {
  check: "M5 12.5 10 17.5 19 7", cross: "M6 6l12 12M18 6 6 18", flag: "M6 21V4h11l-2 4 2 4H6", block: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M6 6l12 12",
  star: "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.1 5.8-5.3-2.9-5.3 2.9 1.1-5.8L3.5 9.7l5.9-.8z",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3", flame: "M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3.5 2.5-4.5C9 12 10 12.5 11 12c-1-3 0-7 1-9z",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5", trophy: "M8 4h8v6a4 4 0 0 1-8 0zM8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 14v4M8 20h8",
  medal: "M8 3l4 7 4-7M12 10a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11M10 15.5l1.5 1.5 2.5-3",
  book: "M12 6C9.5 4 6 4 4 5v14c2-1 5.5-1 8 1 2.5-2 6-2 8-1V5c-2-1-5.5-1-8 1zM12 6v14", books: "M5 4h4v16H5zM9 6h4v14H9zM14 6.5l4-1 2.5 14-4 1z",
  note: "M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h5", clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3.5 2", bell: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4",
  download: "M12 4v11M7 11l5 5 5-5M5 20h14", install: "M7 3h10v18H7zM12 8v7M9 12.5l3 3 3-3", megaphone: "M4 10v4h3l9 5V5l-9 5zM19 9.5a4 4 0 0 1 0 5",
  target: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9M12 11.5v1", bolt: "M13 3 5 13.5h6L10 21l8-10.5h-6z",
  pencil: "M4 20l1-4.5L16 4.5 19.5 8 8.5 19zM14 6.5 17.5 10", mountain: "M3 19 9.5 7l4 7 2.5-3.5L21 19z", repeat: "M5 9a7 7 0 0 1 12-3l2 2M19 4v4h-4M19 15a7 7 0 0 1-12 3l-2-2M5 20v-4h4",
  bulb: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 11c.5.5.5 1 .5 1.5h6c0-.5 0-1 .5-1.5A6 6 0 0 0 12 3z", gem: "M7 4h10l4 5-9 11L3 9zM3 9h18M9.5 9 12 20l2.5-11L12 4z",
  columns: "M3 9l9-5 9 5zM5 20h14M6.5 9v8M10 9v8M14 9v8M17.5 9v8", compass: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M15.5 8.5l-2 5-5 2 2-5z",
  spark: "M12 3l1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8zM19 17v4M17 19h4", sunrise: "M3 18h18M7 18a5 5 0 0 1 10 0M12 4v5M9 7l3-3 3 3M4 12l2 1.5M20 12l-2 1.5",
  moon: "M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z", bookmark: "M7 4h10v17l-5-4-5 4z", hourglass: "M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9",
  dragon: "M4 20c0-6 2-10 6-11L8 4l5 3 4-3v5l3 3-2 3h-5c-2 0-3 2-3 5M15 10h.01", crown: "M4 18h16M4 18 3 7l5 4 4-7 4 7 5-4-1 11", heart: "M12 20S4 15 4 9.5A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.5C20 15 12 20 12 20z",
  heartOff: "M12 20S4 15 4 9.5A4.2 4.2 0 0 1 12 7l-2 4 4 2-2 4M12 7a4.2 4.2 0 0 1 8 2.5C20 15 12 20 12 20", timer: "M12 6a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 14V10M9 2h6", swirl: "M12 12a2 2 0 1 1 2 2c-2.500 0-5-2-5-4.500S11.500 5 14 5c4 0 7 3 7 7a9 9 0 0 1-18 0",
  grad: "M2 9l10-5 10 5-10 5zM6 11.5V17c3 3 9 3 12 0v-5.500M22 9v6", rocket: "M12 3c4 2 6 6 5 11l-3 2h-4l-3-2c-1-5 1-9 5-11zM12 9h.01M7 14l-3 4 4-1M17 14l3 4-4-1M11 19l1 2 1-2",
  fox: "M4 4l5 4h6l5-4-1 9-7 7-7-7zM9 12h.01M15 12h.01M10.500 16h3", tiger: "M5 5l4 2h6l4-2v9a7 6 0 0 1-14 0zM9 12h.01M15 12h.01M12 7v3M5 14h3M16 14h3M11 16h2",
  panda: "M12 5a8 7.500 0 1 0 0 15 8 7.500 0 0 0 0-15M7 7a2.500 2.500 0 1 1 2-3M17 7a2.500 2.500 0 1 0-2-3M8 11.500l2 1M16 11.500l-2 1M11 16h2", owl: "M5 5l3 2a8 8 0 0 1 8 0l3-2v9a7 7 0 0 1-14 0zM9 9.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4M15 9.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4M11 15.500l1 1.500 1-1.500",
  dolphin: "M3 15c2-7 9-10 14-6l4 1-3 2c0 5-4 8-9 7l-3 2v-4zM10 8c0-2 1-4 3-4 0 1 0 3 1 4M16 11h.01",
  swords: "M4 4h4l10 10M20 4h-4L6 14M4 18l3 3M20 18l-3 3M5 15l4 4M19 15l-4 4",
};
export type IconName = keyof typeof P;

export default function Icon({ name, size = 18, label, className = "" }: { name: IconName; size?: number; label?: string; className?: string }) {
  return (
    <svg className={`icon ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path d={P[name]} />
    </svg>
  );
}

// Badges, bosses, avatars and accessories are stored as emoji; they are drawn with these icons.
const STORED: Record<string, IconName> = {
  "✏️": "pencil", "🎯": "target", "🧗": "mountain", "💯": "medal", "🔁": "repeat", "🧠": "bulb", "📝": "note", "💎": "gem", "⚡": "bolt", "🏛️": "columns", "🔥": "flame", "📅": "calendar", "🗓️": "calendar", "⏳": "hourglass", "🏹": "target",
  "📗": "book", "📚": "books", "🧭": "compass", "⛰️": "mountain", "✨": "spark", "🌅": "sunrise", "🦉": "owl", "🔖": "bookmark", "🗒️": "note",
  "🐉": "dragon", "🦖": "dragon", "📆": "calendar", "👑": "crown", "❤️": "heart", "⏱️": "timer", "🌀": "swirl",
  "⭐": "star", "📘": "book", "🎓": "grad", "🏅": "medal", "🏆": "trophy",
  "🦊": "fox", "🐯": "tiger", "🐼": "panda", "🐬": "dolphin", "🚀": "rocket", "🌟": "spark",
};
/** A stored picture as an icon; anything unknown is shown as it is. */
export function Glyph({ g, size, label }: { g: string; size?: number; label?: string }) {
  const name = STORED[g] ?? STORED[`${g}️`];
  return name ? <Icon name={name} size={size} label={label} /> : <>{g}</>;
}
