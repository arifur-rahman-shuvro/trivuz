"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FLAGS } from "@/lib/flags";
import { GROUPS, signupProfile } from "@/lib/signup";
import { supabase, rememberMe } from "@/lib/supabase";
import AuthLayout from "./AuthLayout";
import Brand from "./Brand";
import Field from "./Fields";
import Google from "./Google";
import Institution from "./Institution";

export default function Register() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [f, setF] = useState({ name: "", email: "", password: "", confirm: "", level: "", group: "", consent: "", guardian: "", institution: "", agree: false });
  const set = (patch: Partial<typeof f>) => { setF((v) => ({ ...v, ...patch })); setMsg(null); };
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  function next(e: React.FormEvent) {
    e.preventDefault();
    if (!f.name.trim()) return setMsg({ text: "Type your name." });
    if (f.password !== f.confirm) return setMsg({ text: "The two passwords are not the same." });
    setMsg(null);
    setStep(2);
  }

  async function finish(e: React.FormEvent) {
    e.preventDefault();
    const data = {
      display_name: f.name.trim(), level: f.level, group_name: f.group || null, consent_by: f.consent,
      guardian_name: f.consent === "guardian" ? f.guardian.trim() : null,
      ...(FLAGS.institution && f.institution ? { institution: f.institution } : {}),
    };
    const profile = signupProfile(data);
    if (!profile) return setMsg({ text: "Choose your class and consent. A guardian’s name cannot be empty." });
    setBusy(true);
    setMsg(null);
    rememberMe(true);
    const res = await supabase.auth.signUp({ email: f.email, password: f.password, options: { data, emailRedirectTo: location.origin } });
    if (res.error) { setBusy(false); return setMsg({ text: res.error.message }); }
    // Without a session the details wait in the account until the first sign-in (see useProfile).
    if (!res.data.session) { setBusy(false); return setSent(true); }
    await supabase.from("profiles").update(profile).eq("id", res.data.session.user.id);
    router.replace("/");
  }

  return (
    <AuthLayout>
      <Brand size={30} stacked />
      {sent ? (
        <>
          <h1>Check your email</h1>
          <p className="p-ok" role="status">We sent a confirmation link to {f.email}. Open it, then log in.</p>
          <Link href="/login" className="p-btn p-btn-main">Go to log in</Link>
        </>
      ) : (
        <>
          <h1>{step === 1 ? "Create your account" : "Academic profile"}</h1>
          <ol className="p-steps" aria-label="Registration steps">
            <li aria-current={step === 1 ? "step" : undefined} className="on"><b>1</b>Create Account</li>
            <li aria-current={step === 2 ? "step" : undefined} className={step === 2 ? "on" : ""}><b>2</b>Academic Profile</li>
          </ol>
          {step === 1 ? (
            <form onSubmit={next}>
              <Field label="Full name" icon="user" type="text" autoComplete="name" placeholder="Enter your full name" maxLength={40} value={f.name} onChange={(e) => set({ name: e.target.value })} required />
              <Field label="Email" icon="mail" type="email" autoComplete="email" placeholder="Enter your email" value={f.email} onChange={(e) => set({ email: e.target.value })} required />
              <Field label="Password" icon="lock" type="password" autoComplete="new-password" placeholder="At least 8 characters" minLength={8} value={f.password} onChange={(e) => set({ password: e.target.value })} required />
              <Field label="Confirm password" icon="lock" type="password" autoComplete="new-password" placeholder="Type it again" minLength={8} value={f.confirm} onChange={(e) => set({ confirm: e.target.value })} required />
              {FLAGS.legal && (
                <div className="p-row"><label><input type="checkbox" required checked={f.agree} onChange={(e) => set({ agree: e.target.checked })} /> I agree to the <Link href="/terms" className="p-link">Terms</Link> and <Link href="/privacy" className="p-link">Privacy Policy</Link></label></div>
              )}
              {msg && <p className="p-bad" role="alert">{msg.text}</p>}
              <button className="p-btn p-btn-main">Continue →</button>
              <Google onError={(text) => setMsg({ text })} />
            </form>
          ) : (
            <form onSubmit={finish}>
              <fieldset className="p-seg">
                <legend>Education level</legend>
                {["SSC", "HSC"].map((l) => (
                  <label key={l} className={f.level === l ? "on" : ""}><input type="radio" name="level" required checked={f.level === l} onChange={() => set({ level: l })} />{l}</label>
                ))}
              </fieldset>
              <label className="p-field"><span>Group</span>
                <span className="p-input"><select value={f.group} onChange={(e) => set({ group: e.target.value })}>
                  <option value="">Not sure</option>{GROUPS.map((g) => <option key={g}>{g}</option>)}
                </select></span>
              </label>
              {FLAGS.institution && <Institution value={f.institution} onChange={(institution) => set({ institution })} />}
              <fieldset className="p-consent">
                <legend>Consent</legend>
                <label><input type="radio" name="consent" required checked={f.consent === "self"} onChange={() => set({ consent: "self" })} /> I am 18 or older</label>
                <label><input type="radio" name="consent" required checked={f.consent === "guardian"} onChange={() => set({ consent: "guardian" })} /> I am under 18 and my parent or guardian agrees</label>
              </fieldset>
              {f.consent === "guardian" && <Field label="Parent or guardian’s name" icon="user" type="text" maxLength={60} value={f.guardian} onChange={(e) => set({ guardian: e.target.value })} required />}
              {msg && <p className="p-bad" role="alert">{msg.text}</p>}
              <button className="p-btn p-btn-main" disabled={busy}>{busy ? "Creating…" : "Complete Registration"}</button>
              <button type="button" className="p-btn p-btn-soft" onClick={() => { setStep(1); setMsg(null); }}>← Back to account</button>
            </form>
          )}
          <p className="p-switch">Already have an account? <Link href="/login" className="p-link">Log in</Link></p>
        </>
      )}
    </AuthLayout>
  );
}
