"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { AdminLink } from "./adminNav";

/** Jump to any admin page this role can open. Ctrl+K or ⌘K. */
export default function AdminSearch({ links }: { links: AdminLink[] }) {
  const router = useRouter();
  const box = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState("");
  const open = () => { setQ(""); if (!box.current?.open) box.current?.showModal(); };
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); open(); } };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const found = links.filter((l) => `${l.group} ${l.label}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <button className="btn muted" onClick={open} aria-label="Search admin pages"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4" /></svg><span className="hidden sm:inline">&nbsp;Search (Ctrl K)</span></button>
      <dialog ref={box} className="sheet" aria-label="Search admin pages" onClick={(e) => e.target === box.current && box.current?.close()}>
        <form className="p-3 space-y-2" onSubmit={(e) => { e.preventDefault(); if (found[0]) { box.current?.close(); router.push(found[0].href); } }}>
          <input className="input" autoFocus placeholder="Go to…" aria-label="Page name" value={q} onChange={(e) => setQ(e.target.value)} />
          <ul className="max-h-[55dvh] overflow-auto">
            {found.map((l) => (
              <li key={l.href}><Link href={l.href} onClick={() => box.current?.close()} className="flex justify-between gap-3 min-h-11 items-center px-2 rounded-lg hover:bg-[var(--soft)]"><span className="font-medium">{l.label}</span><span className="muted">{l.group}</span></Link></li>
            ))}
            {!found.length && <li className="muted p-2">No page matches.</li>}
          </ul>
        </form>
      </dialog>
    </>
  );
}
