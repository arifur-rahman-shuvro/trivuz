import type { Format } from "./arena.ts";

export type Card = { id: string; name: string; avatar: string | null; level: string | null; rating: number; games: number };
export type Invite = { match_id: string; name: string; format: Format; scope_name: string | null; total: number };
export type Social = { player_id: string; open: boolean; friends: Card[]; incoming: Card[]; outgoing: Card[]; blocked: { id: string; name: string }[]; invites: Invite[] };
export type Head = Card & { played: number; won: number; lost: number };

/** Shown as XXXX-XXXX so it is easy to read out. */
export const showId = (id: string) => `${id.slice(0, 4)}-${id.slice(4)}`;
/** Friends ordered as a small leaderboard: ranked players by rating, then those still in placement. */
export const byRating = (list: Card[], placements: number) =>
  [...list].sort((a, b) => Number(b.games >= placements) - Number(a.games >= placements) || b.rating - a.rating || a.name.localeCompare(b.name));
