"use client";
import { useState } from "react";

/** The sidebar can shrink to icons on large screens; the choice stays on this device. */
export function useRail(): [boolean, () => void] {
  const [rail, setRail] = useState(() => { try { return localStorage.getItem("rail") === "1"; } catch { return false; } });
  return [rail, () => { setRail(!rail); try { localStorage.setItem("rail", rail ? "0" : "1"); } catch {} }];
}
