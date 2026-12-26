"use client";
import { useEffect, useState } from "react";
import { useMe } from "@/shell/Shell";
import Avatar from "./Avatar";
import RankEmblem from "./RankEmblem";
import { rankOf } from "@/lib/rank";
import { showId } from "@/lib/social";
import { rpc, supabase } from "@/lib/supabase";
import type { Home } from "@/lib/arena";

/** Who you are: picture, player ID, class, match rank and when you joined. */
export default function ProfileHeader({ name, photo }: { name: string; photo: string | null }) {
  const me = useMe();
  const [id, setId] = useState("");
  const [rating, setRating] = useState<Home["rating"]>(null);
  const [joined, setJoined] = useState("");
  useEffect(() => {
    rpc<{ player_id: string }>("my_friends").then((s) => setId(s.player_id), () => {});
    rpc<Home>("arena_home").then((h) => setRating(h.rating), () => {});
    supabase.auth.getUser().then(({ data: { user } }) => user?.created_at && setJoined(user.created_at));
  }, []);
  const rank = rankOf(rating?.rating ?? 1000, rating?.games ?? 0);
  return (
    <section className="card card-hero flex items-center gap-3">
      <Avatar me={{ display_name: name, avatar: me.avatar, frame: me.frame, accessory: me.accessory, photo_path: photo }} large />
      <div className="flex-1 min-w-0">
        <p className="text-lg font-bold truncate">{name}</p>
        <p className="muted text-sm">{[me.level, rank?.name ?? "Unranked"].filter(Boolean).join(" · ")}</p>
        {id && <p className="text-sm font-mono">ID {showId(id)}</p>}
        {joined && <p className="muted text-xs">Joined {new Date(joined).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</p>}
      </div>
      <RankEmblem rank={rank} size={56} />
    </section>
  );
}
