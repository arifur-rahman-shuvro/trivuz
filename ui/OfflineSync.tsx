"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { queued, sync } from "@/lib/offline";

/** Sends offline answers when the connection is back, and says when there is none. */
export default function OfflineSync() {
  const path = usePathname();
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>, wait = 30000, live = true;
    const go = async () => {
      clearTimeout(timer);
      setOffline(!navigator.onLine);
      try {
        await sync();
        wait = 30000;
      } catch {
        wait = Math.min(wait * 2, 600000);
      }
      if (live && (await queued().catch(() => [])).length) timer = setTimeout(go, wait);
    };
    go();
    const seen = () => document.visibilityState === "visible" && go();
    window.addEventListener("online", go);
    window.addEventListener("offline", go);
    window.addEventListener("offlinechange", go);
    document.addEventListener("visibilitychange", seen);
    // Keep the saved offline screen up to date with the latest release.
    if (navigator.onLine) navigator.serviceWorker?.ready.then((r) => r.active?.postMessage("refresh"), () => {});
    return () => {
      live = false;
      clearTimeout(timer);
      window.removeEventListener("online", go);
      window.removeEventListener("offline", go);
      window.removeEventListener("offlinechange", go);
      document.removeEventListener("visibilitychange", seen);
    };
  }, []);

  if (!offline || path === "/offline") return null;
  return (
    <p role="status" className="fixed top-0 inset-x-0 z-50 text-center text-sm p-2 pt-[max(0.5rem,env(safe-area-inset-top))]" style={{ background: "var(--soft)" }}>
      No internet. <a href="/offline" className="underline font-semibold">Practise offline</a>
    </p>
  );
}
