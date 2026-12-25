"use client";
import { useEffect, useState } from "react";
import { ACCENTS, SIZES, read, write } from "@/lib/prefs";
import { feedback } from "@/lib/feedback";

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
    <section className="card space-y-2">
      <h2 className="font-semibold">Colour</h2>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Accent colour">
        {ACCENTS.map(([v, l]) => (
          <button key={v} className={`swatch ${prefs.accent === v ? "swatch-on" : ""}`} data-swatch={v} aria-label={l} aria-pressed={prefs.accent === v} onClick={() => set("accent", v)}>{prefs.accent === v ? "✓" : ""}</button>
        ))}
      </div>
      <h2 className="font-semibold">Text size</h2>
      <div className="flex gap-2" role="group" aria-label="Text size">
        {SIZES.map(([v, l]) => <button key={l} className={`btn flex-1 !px-1 ${prefs.textSize === v ? "chip-on" : ""}`} aria-pressed={prefs.textSize === v} onClick={() => set("textSize", v)}>{l}</button>)}
      </div>
      <label className="flex items-center gap-3 min-h-11 cursor-pointer"><input type="checkbox" checked={prefs.sound === "1"} onChange={(e) => set("sound", e.target.checked ? "1" : "0")} />Sounds for answers and rewards</label>
      <label className="flex items-center gap-3 min-h-11 cursor-pointer"><input type="checkbox" checked={prefs.haptics === "1"} onChange={(e) => set("haptics", e.target.checked ? "1" : "0")} />Vibration (phones that support it)</label>
    </section>
  );
}
