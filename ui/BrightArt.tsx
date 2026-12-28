// The small drawings of the bright Home look. All decorative.

export function Sprig({ className }: { className: string }) {
  return <img src="/home/leaf-sprig.webp" alt="" aria-hidden="true" className={`hb-deco ${className}`} />;
}

export function HeaderArt() {
  return (
    <div className="hb-header-art" aria-hidden="true">
      <svg className="hb-birds" viewBox="0 0 60 36" fill="none" stroke="#4f8fe8" strokeWidth="2" strokeLinecap="round"><path d="M2 12q8-9 13 0q6-10 16-10M30 30q7-8 12 0q5-8 14-8" /></svg>
      <svg className="hb-glass" viewBox="0 0 100 90">
        <defs><linearGradient id="hb-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".95" /><stop offset="1" stopColor="#6fb2ff" stopOpacity=".35" /></linearGradient></defs>
        <path d="M50 4 96 84H4z M50 30 28 70h44z" fill="url(#hb-glass)" fillRule="evenodd" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
      </svg>
      <Sprig className="hb-s1" />
      <Sprig className="hb-s2" />
      <img src="/home/books-cap.webp" alt="" className="hb-books" />
    </div>
  );
}

export function TrophyArt() {
  return (
    <div className="hb-trophy" aria-hidden="true">
      <Sprig className="hb-s1" />
      <Sprig className="hb-s2" />
      <img src="/home/trophy.webp" alt="" className="hb-cup" />
      <svg viewBox="0 0 100 100" fill="#7fb6ff"><path d="m10 22 2.5 7 7 2.500-7 2.500-2.500 7-2.500-7-7-2.500 7-2.500zM88 10l2 5.500 5.500 2-5.500 2-2 5.500-2-5.500-5.500-2 5.500-2z" /><path d="m84 62 1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500z" fill="#ffc94a" /></svg>
    </div>
  );
}

const ICONS = {
  solved: <><circle cx="16" cy="16" r="15" fill="#17a55b" /><path d="m9 16.500 5 5 9-10" fill="none" stroke="#fff" strokeWidth="3.500" /></>,
  accuracy: <><circle cx="16" cy="16" r="15" fill="#ff6a2b" /><circle cx="16" cy="16" r="8" fill="none" stroke="#fff" strokeWidth="2.500" /><circle cx="16" cy="16" r="2.500" fill="#fff" /><path d="m16 16 9-9" stroke="#fff" strokeWidth="2.500" /></>,
  time: <><circle cx="16" cy="16" r="15" fill="#5b2fd6" /><path d="M16 8v9l6 3" fill="none" stroke="#fff" strokeWidth="3" /></>,
  question: <><circle cx="16" cy="16" r="15" fill="#5b2fd6" /><path d="M12 12.500c0-5 8.500-5 8.500 0 0 3.500-4.500 3.500-4.500 7" fill="none" stroke="#fff" strokeWidth="3" /><circle cx="16" cy="24" r="2" fill="#fff" /></>,
  stopwatch: <><circle cx="16" cy="18" r="11" fill="#dfe8ff" stroke="#1d46d8" strokeWidth="3" /><path d="M16 12v6l4 2M12 3h8M16 3v4" fill="none" stroke="#1d46d8" strokeWidth="2.500" /></>,
  cap: <><path d="M1 12 16 5l15 7-15 7z" fill="#1d46d8" /><path d="M8 17v7c4 4 12 4 16 0v-7l-8 4z" fill="#3a6cf0" /><path d="M29 13v9" stroke="#1d46d8" strokeWidth="2" /></>,
  star: <path d="m16 2 4.200 8.800 9.600 1.300-7 6.700 1.800 9.600L16 23.700l-8.600 4.700 1.800-9.600-7-6.700 9.600-1.300z" fill="#ffc22e" stroke="#e8940c" strokeWidth="1.500" />,
  flame: <path d="M16 2c1 7 10 9 10 18a10 10 0 0 1-20 0c0-4 2-7 5-9 0 3 1 5 3 5-2-5-1-10 2-14z" fill="#ff8a1f" />,
  calendar: <><rect x="4" y="6" width="24" height="22" rx="5" fill="#2b39c9" /><rect x="7" y="13" width="18" height="12" rx="2" fill="#fff" /><path d="M11 3v6M21 3v6" stroke="#2b39c9" strokeWidth="3" /><path d="M11 17h4v4h-4z" fill="#2b39c9" /></>,
  bars: <><path d="M3 30V22h5v8zM11 30V17h5v13zM19 30V12h5v18zM27 30V6h5v24z" fill="#1cb5b0" opacity=".75" /><path d="m22 8 7-6 1 8" fill="none" stroke="#149a96" strokeWidth="2.500" /></>,
  trend: <><path d="M1 30 10 18l6 5L30 6v24z" fill="#ff8a4a" opacity=".22" /><path d="M1 28 10 18l6 5L29 7M21 6h9v9" fill="none" stroke="#f4652a" strokeWidth="3" /></>,
  prism: <><path d="M16 3 30 28H2z" fill="#6a3ff0" /><path d="M16 3 30 28H16z" fill="#4a24c8" /><path d="m16 13 7 12H9z" fill="#9d7bff" /></>,
  clock: <><circle cx="16" cy="16" r="13" fill="#eef3ff" stroke="#2f6bea" strokeWidth="4" /><path d="M16 9v8l5 3" fill="none" stroke="#1d46d8" strokeWidth="3" /></>,
  chart: <><path d="M3 30V17h7v13zM13 30V9h7v21zM23 30V2h7v28z" fill="#5b32e0" /></>,
  paper: <><rect x="3" y="2" width="21" height="26" rx="4" fill="#2f6bea" /><path d="M8 9h11M8 15h11M8 21h6" stroke="#fff" strokeWidth="2.500" /><circle cx="23" cy="23" r="8.500" fill="#17a55b" stroke="#fff" strokeWidth="1.500" /><path d="m19 23 3 3 5-5.500" fill="none" stroke="#fff" strokeWidth="2.500" /></>,
  glass: <><path d="M8 3h16M8 29h16" stroke="#6a3fd0" strokeWidth="3.500" /><path d="M10 5c0 7 5 8 5 11s-5 4-5 11h12c0-7-5-8-5-11s5-4 5-11z" fill="#efe6ff" stroke="#8a63e8" strokeWidth="2" /><path d="M12 26c1-4 3-4 4-6 1 2 3 2 4 6zM13 9h6l-3 4z" fill="#8a4bef" /></>,
};

export function Mark({ name, size = 24, className = "" }: { name: keyof typeof ICONS; size?: number; className?: string }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 32 32" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>;
}
