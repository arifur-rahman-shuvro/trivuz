"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { rpc } from "@/lib/supabase";
import { quiet, type Inbox, type Notify } from "@/lib/notify";

export default function Bell({ prefs, wide }: { prefs: Notify; wide?: boolean }) {
  const [unread, setUnread] = useState(0);
  const path = usePathname();
  useEffect(() => { rpc<Inbox>("my_notifications").then((d) => setUnread(d.unread), () => {}); }, [path]);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  const shown = quiet(prefs, hour) ? 0 : unread;
  return (
    <Link href="/inbox" aria-label={shown ? `Notifications, ${shown} new` : "Notifications"} className={wide ? "flex items-center gap-3 px-3 py-2" : "relative inline-flex w-11 h-11 items-center justify-center"}>
      <span className="relative inline-block" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 8H4c0-1 2-2 2-8M10 21h4" /></svg>
        {shown > 0 && <span className="dot">{shown > 9 ? "9+" : shown}</span>}
      </span>
      {wide && <span>Notifications</span>}
    </Link>
  );
}
