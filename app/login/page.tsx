"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function Login() {
  const router = useRouter();
  const [signup, setSignup] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(location.search).has("ended")) setMsg({ text: "You were signed out because this account signed in on another device." });
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const res = signup
      ? await supabase.auth.signUp({ email, password, options: { data: { display_name: name }, emailRedirectTo: location.origin } })
      : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (res.error) return setMsg({ text: res.error.message });
    if (!res.data.session) return setMsg({ ok: true, text: "Check your email to confirm the account, then log in." });
    router.replace("/");
  }

  return (
    <main className="auth">
      <div className="auth-art">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon-512.png" alt="" width={220} height={220} />
        <h1 lang="bn">ত্রিভুজ</h1>
        <p>SSC and HSC MCQ practice</p>
      </div>
      <form onSubmit={submit} className="card space-y-3">
        <h2 className="text-xl font-bold">{signup ? "Create your account" : "Welcome back"}</h2>
        {signup && (
          <label className="block">Display name
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required />
          </label>
        )}
        <label className="block">Email
          <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="block">Password
          <input className="input" type="password" autoComplete={signup ? "new-password" : "current-password"} minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {msg && <p className={msg.ok ? "success" : "error"} role="alert">{msg.text}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>{signup ? "Create account" : "Log in"}</button>
        {!signup && (
          <button type="button" className="muted underline w-full min-h-11" onClick={async () => {
            if (!email) return setMsg({ text: "Type your email first." });
            const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/reset` });
            setMsg(error ? { text: error.message } : { ok: true, text: "If that email has an account, a password link is on its way." });
          }}>Forgot password?</button>
        )}
        <button type="button" className="btn w-full" onClick={() => { setSignup(!signup); setMsg(null); }}>
          {signup ? "I already have an account" : "Create a new account"}
        </button>
      </form>
    </main>
  );
}
