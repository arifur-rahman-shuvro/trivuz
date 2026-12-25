"use client";
import { useEffect } from "react";
import { supabase } from "@/lib/supabase";

const sent = new Set<string>();

/** Tells the admins about a crash or a very slow load. Only signed-in people are recorded, and nothing they typed. */
export function report(kind: "error" | "slow", message: string) {
  const key = `${kind}:${message}:${location.pathname}`;
  if (sent.has(key) || sent.size >= 10 || !navigator.onLine) return;
  sent.add(key);
  supabase.rpc("log_error", { p_kind: kind, p_message: message, p_page: location.pathname, p_agent: navigator.userAgent }).then(() => {}, () => {});
}

export default function ErrorReport() {
  useEffect(() => {
    const failed = (e: ErrorEvent) => report("error", e.message);
    const rejected = (e: PromiseRejectionEvent) => report("error", String(e.reason?.message ?? e.reason));
    const loaded = () => setTimeout(() => {
      const [nav] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
      if (nav && nav.loadEventEnd > 8000) report("slow", "The first load took more than 8 seconds");
    });
    window.addEventListener("error", failed);
    window.addEventListener("unhandledrejection", rejected);
    if (document.readyState === "complete") loaded();
    else window.addEventListener("load", loaded, { once: true });
    return () => { window.removeEventListener("error", failed); window.removeEventListener("unhandledrejection", rejected); };
  }, []);
  return null;
}
