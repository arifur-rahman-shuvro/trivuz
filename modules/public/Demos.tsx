"use client";
import { useState } from "react";

/* Small working samples of the real features. All numbers here are examples. */
export function PracticeDemo() {
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <div className="p-demo">
      <p>Which is a unit of force?</p>
      {["Joule", "Newton", "Watt"].map((o, i) => (
        <button type="button" key={o} className={picked === null ? "" : i === 1 ? "right" : picked === i ? "wrong" : ""} onClick={() => setPicked(i)}>{o}</button>
      ))}
      <small role="status">{picked === null ? "Tap an answer" : picked === 1 ? "Correct!" : "Not this one. It is Newton."}</small>
    </div>
  );
}

export function ExamDemo() {
  const [q, setQ] = useState(1);
  const [flags, setFlags] = useState<number[]>([]);
  return (
    <div className="p-demo">
      <p>Question {q} of 10</p>
      <div className="p-demo-grid">{Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <button type="button" key={n} aria-label={`Question ${n}`} className={flags.includes(n) ? "wrong" : n === q ? "right" : ""} onClick={() => setQ(n)}>{n}</button>)}</div>
      <button type="button" onClick={() => setFlags(flags.includes(q) ? flags.filter((x) => x !== q) : [...flags, q])}>{flags.includes(q) ? "Remove mark" : "Mark for review"}</button>
    </div>
  );
}

export function ReviseDemo() {
  const [open, setOpen] = useState<number | null>(null);
  const items = [["Newton’s third law", "Every action has an equal and opposite reaction."], ["Cell powerhouse", "Mitochondria."], ["pH of pure water", "7 at 25 °C."]];
  return (
    <div className="p-demo">
      <p>Mistake notebook</p>
      {items.map(([q, a], i) => <button type="button" key={q} aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>{q}{open === i && <small>{a}</small>}</button>)}
    </div>
  );
}

const SERIES = { "7d": [42, 55, 51, 68, 64, 79, 86], "30d": [35, 48, 44, 60, 72, 70, 82], "90d": [28, 33, 47, 52, 66, 74, 81] };

export function Chart() {
  const [range, setRange] = useState<keyof typeof SERIES>("7d");
  const pts = SERIES[range].map((v, i) => `${i * 40},${100 - v}`).join(" ");
  return (
    <div className="p-chart">
      <div>{(Object.keys(SERIES) as (keyof typeof SERIES)[]).map((r) => <button type="button" key={r} aria-pressed={r === range} onClick={() => setRange(r)}>{r}</button>)}</div>
      <svg viewBox="-4 0 248 100" role="img" aria-label={`Example accuracy over ${range}`}><polyline points={pts} fill="none" stroke="#7c5cfa" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />{SERIES[range].map((v, i) => <circle key={i} cx={i * 40} cy={100 - v} r="3.5" fill="#fff" stroke="#5c24f3" strokeWidth="2" />)}</svg>
    </div>
  );
}
