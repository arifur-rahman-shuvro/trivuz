"use client";
import { supabase } from "@/lib/supabase";

export default function Suspended({ reason }: { reason: string | null }) {
  return (
    <main className="mx-auto max-w-sm p-4 pt-16 space-y-3">
      <h1 className="text-2xl font-bold">Account suspended</h1>
      <p>{reason || "Please contact the ত্রিভুজ team."}</p>
      <button className="btn w-full" onClick={async () => { await supabase.auth.signOut(); location.href = "/login"; }}>Log out</button>
    </main>
  );
}
