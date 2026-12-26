// Small line drawings for empty and waiting screens, in the theme's own colours.
const ART = {
  matches: <><circle cx="38" cy="40" r="15" /><circle cx="102" cy="40" r="15" /><path d="M16 78c2-16 11-23 22-23s20 7 22 23M80 78c2-16 11-23 22-23s20 7 22 23" /><path className="art-accent" d="M74 26l-10 18h10l-8 18" /></>,
  list: <><rect x="35" y="12" width="70" height="72" rx="8" /><path d="M48 32h44M48 48h44M48 64h26" /><path className="art-accent" d="M92 62l8 8 16-18" /></>,
  done: <><circle cx="70" cy="48" r="32" /><path className="art-accent" d="M54 49l11 11 22-23" /><path d="M20 30v10M15 35h10M118 62v10M113 67h10M112 18v6M109 21h6" /></>,
};
export default function Art({ kind }: { kind: keyof typeof ART }) {
  return <svg className="art" viewBox="0 0 140 96" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ART[kind]}</svg>;
}
/** Rings that widen from your picture while the server looks for an opponent. */
export function Radar({ children }: { children: React.ReactNode }) {
  return <div className="radar" aria-hidden="true"><i /><i /><i /><span>{children}</span></div>;
}
