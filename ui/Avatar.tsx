"use client";
import { Glyph } from "./Icon";
import { useCosmetics } from "@/lib/useCosmetics";
import { useMyPhoto } from "@/lib/photo";
import type { Profile } from "@/lib/profile";

type Look = Pick<Profile, "display_name" | "avatar" | "frame" | "accessory"> & { photo_path?: string | null };

/** Picture with the earned frame and accessory. */
export default function Avatar({ me, large }: { me: Look; large?: boolean }) {
  const all = useCosmetics();
  const photo = useMyPhoto(me.photo_path);
  const value = (key: string | null) => all.find((c) => c.key === key)?.value;
  const frame = value(me.frame), extra = value(me.accessory);
  return (
    <span className="relative inline-block" aria-hidden="true">
      <span className={`avatar ${large ? "avatar-lg" : ""}`} style={frame ? { boxShadow: `0 0 0 3px ${frame}` } : undefined}>{photo ? <img src={photo} alt="" className="size-full rounded-full object-cover" /> : me.avatar ? <Glyph g={me.avatar} size={large ? 38 : 24} /> : [...me.display_name.trim()][0]?.toUpperCase() ?? "?"}</span>
      {extra && <span className="accessory"><Glyph g={extra} size={18} /></span>}
    </span>
  );
}
