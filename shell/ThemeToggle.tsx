"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { paintBar, setTheme } from "@/lib/theme";
import { useTheme } from "@/lib/useTheme";

const SUN = "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500 19 19M5 19l1.500-1.500M17.500 6.500 19 5";
const MOON = "M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z";
const Mark = ({ d }: { d: string }) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

/** Light or Dark, from any page. The thumb shows which one is on. */
export default function ThemeToggle({ wide }: { wide?: boolean }) {
  const theme = useTheme();
  const dark = theme === "dark";
  const path = usePathname();
  useEffect(() => { if (theme) paintBar(dark ? "dark" : "light"); }, [theme, dark, path]);
  return (
    <button type="button" role="switch" aria-checked={dark} aria-label="Dark theme" title={dark ? "Switch to Light" : "Switch to Dark"} className={`theme-toggle ${wide ? "theme-wide" : ""}`} onClick={() => setTheme(dark ? "light" : "dark")}>
      <span className="theme-track"><i /><Mark d={SUN} /><Mark d={MOON} /></span>
      {wide && <span>{dark ? "Dark theme" : "Light theme"}</span>}
    </button>
  );
}
