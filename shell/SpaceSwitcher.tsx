"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { signOut } from "@/lib/push";
import { ROLE_LABELS } from "@/lib/roles";
import type { Profile } from "@/lib/profile";

export type Space = "student" | "admin";

export const initial = (me: Profile) => me.avatar ?? [...me.display_name.trim()][0]?.toUpperCase() ?? "?";

export function rememberSpace(space: Space) {
  try { localStorage.setItem("space", space); sessionStorage.setItem("opened", "1"); } catch {}
}

const Line = ({ d }: { d: string }) => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

/** Staff switch between the two environments, the way a profile and a page are switched. */
export default function SpaceSwitcher({ me, space, wide }: { me: Profile; space: Space; wide?: boolean }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [leaving, setLeaving] = useState(false);

  function go(to: Space) {
    dialog.current?.close();
    if (to === space) return;
    rememberSpace(to);
    router.push(to === "admin" ? "/admin" : "/");
  }
  const choice = (to: Space, title: string, sub: string, mark: string) => (
    <button className="sw-row" aria-current={space === to} onClick={() => go(to)}>
      <span className="sw-face" aria-hidden="true">{mark}</span>
      <span className="sw-name"><b>{title}</b><span>{sub}</span></span>
      {space === to && <Line d="M4 13l5 5L20 6" />}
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
      <dialog ref={dialog} className="sheet sw" aria-label="Switch view" onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}>
        <div className="sw-in">
          <span className="sw-handle" aria-hidden="true" />
          <p className="sw-title">Switch to</p>
          {choice("student", me.display_name, "Student view", initial(me))}
          {choice("admin", "ত্রিভুজ Admin", ROLE_LABELS[me.role], "▲")}
          <Link href="/me" className="sw-btn" onClick={() => { dialog.current?.close(); rememberSpace("student"); }}><Line d="M4 20h16M6 20v-7h3v7M10.500 20V5h3v15M15 20v-10h3v10" />My Space</Link>
          <button className="sw-btn" disabled={leaving} onClick={async () => { setLeaving(true); await signOut(); router.replace("/login"); }}><Line d="M14 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8M10 12h11M17 8l4 4-4 4" />{leaving ? "Logging out…" : "Log out"}</button>
          <button className="sw-btn" onClick={() => dialog.current?.close()}><Line d="M6 6l12 12M18 6 6 18" />Close</button>
        </div>
      </dialog>
    </>
  );
}
