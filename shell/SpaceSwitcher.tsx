"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { supabase } from "@/lib/supabase";
import { ROLE_LABELS } from "@/lib/roles";
import type { Profile } from "@/lib/profile";

export type Space = "student" | "admin";

export const initial = (me: Profile) => me.avatar ?? [...me.display_name.trim()][0]?.toUpperCase() ?? "?";

export function rememberSpace(space: Space) {
  try { localStorage.setItem("space", space); sessionStorage.setItem("opened", "1"); } catch {}
}

/** Staff switch between the two environments, the way a profile and a page are switched. */
export default function SpaceSwitcher({ me, space, wide }: { me: Profile; space: Space; wide?: boolean }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);

  function go(to: Space) {
    dialog.current?.close();
    if (to === space) return;
    rememberSpace(to);
    router.push(to === "admin" ? "/admin" : "/");
  }
  const choice = (to: Space, title: string, sub: string, mark: string) => (
    <button className={`switch-row ${space === to ? "chip-on" : ""}`} aria-current={space === to} onClick={() => go(to)}>
      <span className={`avatar ${to === "admin" ? "avatar-admin" : "avatar-student"}`} aria-hidden="true">{mark}</span>
      <span className="flex-1 text-left"><b className="block">{title}</b><span className="muted">{sub}</span></span>
      {space === to && <span aria-hidden="true">✓</span>}
    </button>
  );

  return (
    <>
      <button className={wide ? "flex items-center gap-3 px-3 py-2 w-full cursor-pointer text-left" : "cursor-pointer"} aria-label={`Switch view. Now in ${space === "admin" ? "Admin panel" : "Student view"}`} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
        <span className="relative inline-block">
          <span className="avatar" aria-hidden="true">{space === "admin" ? "▲" : initial(me)}</span>
          <span className="switch-badge" aria-hidden="true">⇄</span>
        </span>
        {wide && <span className="truncate">{me.display_name}<span className="muted block">Switch view</span></span>}
      </button>
      <dialog ref={dialog} className="sheet" aria-label="Switch view" onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}>
        <div className="p-4 space-y-2">
          <p className="font-semibold">Switch to</p>
          {choice("student", me.display_name, "Student view", initial(me))}
          {choice("admin", "ত্রিভুজ Admin", ROLE_LABELS[me.role], "▲")}
          <Link href="/me" className="btn w-full" onClick={() => rememberSpace("student")}>My profile</Link>
          <button className="btn w-full" onClick={async () => { await supabase.auth.signOut(); router.replace("/login"); }}>Log out</button>
          <button className="btn w-full" onClick={() => dialog.current?.close()}>Close</button>
        </div>
      </dialog>
    </>
  );
}
