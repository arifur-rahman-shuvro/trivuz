/* eslint-disable @next/next/no-img-element */
/** A decorative image from public/. */
export const art = (path: string, className?: string) => <img src={`/${path}.webp`} alt="" aria-hidden="true" className={className} />;
export const ARROW = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" /></svg>;

/** Game modes. The first four are the tiles on Compete; all of them are listed under Explore All. */
export const MODE_CARDS = [
  { href: "/arena?mode=ranked", tone: "ranked", icon: "compete/swords", name: ["Ranked", "Match"], about: "Climb the ladder" },
  { href: "/arena?mode=quick", tone: "quick", icon: "practice/i-bolt", name: ["Quick", "Match"], about: "Jump in fast" },
  { href: "/friends", tone: "friends", icon: "compete/friends", name: ["Friends", "Battle"], about: "Challenge friends" },
  { href: "/arena?mode=quick&format=survival", tone: "survival", icon: "compete/survival", name: ["Survival"], about: "How long can you last?" },
] as const;
