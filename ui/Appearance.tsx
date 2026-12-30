/* eslint-disable @next/next/no-img-element */
"use client";
import { useEffect, useState } from "react";
import { ACCENTS, SIZES, read, write } from "@/lib/prefs";
import { feedback } from "@/lib/feedback";
import { Glyph, PATHS } from "@/modules/play/parts";

/** A setting that is on or off, with its picture. */
export function Toggle({ art, label, note, checked, onChange }: { art: string; label: string; note?: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="tp-card ms-toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}{note && <span className="tp-note">{note}</span>}</span>
      <img src={`/myspace/${art}.webp`} alt="" width={62} height={56} loading="lazy" />
    </label>
  );
}

/** Accent colour, text size, sounds and vibration. */
export default function Appearance() {
  const [prefs, setPrefs] = useState({ accent: "violet", textSize: "", sound: "0", haptics: "0" });
  useEffect(() => { setPrefs({ accent: read("accent", "violet"), textSize: read("textSize"), sound: read("sound", "0"), haptics: read("haptics", "0") }); }, []);
  const set = (key: keyof typeof prefs, value: string) => {
    write(key, value);
    setPrefs((p) => ({ ...p, [key]: value }));
    if ((key === "sound" || key === "haptics") && value === "1") feedback("right");
  };
  return (
    <>
      <section className="tp-card">
        <h2><Glyph d={PATHS.palette} /> Colour</h2>
        <div className="flex flex-wrap gap-3" role="group" aria-label="Accent colour">
          {ACCENTS.map(([v, l]) => (
            <button key={v} type="button" className={`swatch ${prefs.accent === v ? "swatch-on" : ""}`} data-swatch={v} aria-label={l} aria-pressed={prefs.accent === v} onClick={() => set("accent", v)}>{prefs.accent === v ? "✓" : ""}</button>
          ))}
        </div>
      </section>
      <section className="tp-card">
        <h2>Text size</h2>
        <div className="ms-seg" role="group" aria-label="Text size">
          {SIZES.map(([v, l]) => <button key={l} type="button" aria-pressed={prefs.textSize === v} onClick={() => set("textSize", v)}>{l}</button>)}
        </div>
      </section>
      <Toggle art="set-sounds" label="Sounds for answers and rewards" checked={prefs.sound === "1"} onChange={(on) => set("sound", on ? "1" : "0")} />
      <Toggle art="set-vibration" label="Vibration (phones that support it)" checked={prefs.haptics === "1"} onChange={(on) => set("haptics", on ? "1" : "0")} />
    </>
  );
}
