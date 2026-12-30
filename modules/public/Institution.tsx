"use client";
import { useState } from "react";

/** Add names here (or load them from a table) to make them searchable. */
const INSTITUTIONS: string[] = [];

export default function Institution({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [manual, setManual] = useState(false);
  const found = value ? INSTITUTIONS.filter((i) => i.toLowerCase().includes(value.toLowerCase()) && i !== value).slice(0, 5) : [];
  return (
    <div>
      <label className="p-field"><span>{manual ? "Institution name" : "Search institution"}</span>
        <span className="p-input"><input value={value} maxLength={100} placeholder="School or college" onChange={(e) => onChange(e.target.value)} /></span>
      </label>
      {!manual && found.map((i) => <button type="button" key={i} className="p-btn p-btn-soft" onClick={() => onChange(i)}>{i}</button>)}
      {!manual && <button type="button" className="p-link" onClick={() => setManual(true)}>＋ Add institution manually</button>}
    </div>
  );
}
