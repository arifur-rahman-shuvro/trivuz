"use client";
import Skeleton from "@/ui/Skeleton";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

/** Reached from the password email; the link itself signs the student in. */
export default function Reset() {
  const router = useRouter();
  const [ready, setReady] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { supabase.auth.getSession().then(({ data }) => setReady(!!data.session)); }, []);
  return (
    <main className="mx-auto max-w-sm p-4 pt-12">
      <h1 className="text-2xl font-bold mb-4">Choose a new password</h1>
      {ready === null && <Skeleton />}
      {ready === false && <p className="error">This link has expired or was already used. <Link href="/login" className="underline">Ask for a new one</Link>.</p>}
      {ready && (
        <form className="card space-y-3" onSubmit={async (e) => {
          e.preventDefault();
          const { error } = await supabase.auth.updateUser({ password });
          if (error) setError(error.message);
          else router.replace("/");
        }}>
          <label className="block">New password<input className="input" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn btn-primary w-full">Save password</button>
        </form>
      )}
    </main>
  );
}
