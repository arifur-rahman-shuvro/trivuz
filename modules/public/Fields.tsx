"use client";
import { useState } from "react";

const PATHS = {
  mail: "M4 6h16v12H4zM4 7l8 6 8-6",
  lock: "M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1-4 4.5-5 8-5s7 1 8 5",
  eye: "M2 12s3.500-6 10-6 10 6 10 6-3.500 6-10 6S2 12 2 12zm10 2.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z",
  off: "M4 4l16 16M9.5 6.3A10 10 0 0 1 12 6c6.500 0 10 6 10 6a17 17 0 0 1-3 3.500M6 8c-2.600 1.800-4 4-4 4s3.500 6 10 6a10 10 0 0 0 3-.5",
};

export function Line({ d }: { d: string }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}

type Props = React.InputHTMLAttributes<HTMLInputElement> & { label: string; icon: "mail" | "lock" | "user" };

export default function Field({ label, icon, type, ...props }: Props) {
  const [show, setShow] = useState(false);
  const secret = type === "password";
  return (
    <label className="p-field">
      <span>{label}</span>
      <span className="p-input">
        <Line d={PATHS[icon]} />
        <input {...props} type={secret && show ? "text" : type} />
        {secret && <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}><Line d={show ? PATHS.eye : PATHS.off} /></button>}
      </span>
    </label>
  );
}
