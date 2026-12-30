"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { rememberMe, supabase } from "@/lib/supabase";
import AuthLayout from "./AuthLayout";
import Brand from "./Brand";
import Field from "./Fields";
import Google from "./Google";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [keep, setKeep] = useState(true);
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    rememberMe(keep);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { setBusy(false); return setMsg({ text: error.message }); }
    router.replace("/");
  }

  async function forgot() {
    if (!email) return setMsg({ text: "Type your email first." });
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/reset` });
    setMsg(error ? { text: error.message } : { ok: true, text: "If that email has an account, a password link is on its way." });
  }

  return (
    <AuthLayout>
      <Brand size={30} stacked />
      <h1>Welcome back!</h1>
      <p className="p-sub">Log in to continue your journey.</p>
      <form onSubmit={submit}>
        <Google onError={(text) => setMsg({ text })} />
        <Field label="Email" icon="mail" type="email" autoComplete="email" placeholder="Enter your email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Field label="Password" icon="lock" type="password" autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <div className="p-row">
          <label><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} /> Remember me</label>
          <button type="button" className="p-link" onClick={forgot}>Forgot password?</button>
        </div>
        {msg && <p className={msg.ok ? "p-ok" : "p-bad"} role="alert">{msg.text}</p>}
        <button className="p-btn p-btn-main" disabled={busy}>{busy ? "Logging in…" : "Log In →"}</button>
      </form>
      <p className="p-switch">Don’t have an account? <Link href="/register" className="p-link">Create an account</Link></p>
    </AuthLayout>
  );
}
