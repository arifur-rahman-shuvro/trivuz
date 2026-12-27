"use client";
import Skeleton from "@/ui/Skeleton";
import { useEffect, useState } from "react";
import Shell from "@/shell/Shell";
import NoteList from "@/ui/NoteList";
import { loadNotes, savedNotes, type Note } from "@/lib/notes";

function Notes() {
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => { loadNotes().then(setNotes, (e) => { setNotes(savedNotes()); setError(e.message); }); }, []);
  const needle = search.trim().toLowerCase();
  const shown = notes?.filter((n) => !needle || `${n.title}\n${n.body}\n${n.where}`.toLowerCase().includes(needle)) ?? [];
  return (
    <>
      <h1 className="text-2xl font-bold">Notes and formula sheets</h1>
      <p className="muted">Once opened, they can also be read on the Offline page.</p>
      {error && <p className="error" role="alert">Showing the copy saved on this device.</p>}
      <input className="input" type="search" placeholder="Search notes" aria-label="Search notes" value={search} onChange={(e) => setSearch(e.target.value)} />
      {!notes && <Skeleton />}
      {notes && !shown.length && <p className="card muted empty">No notes here yet.</p>}
      <NoteList notes={shown} />
    </>
  );
}

export default function Page() {
  return <Shell><Notes /></Shell>;
}
