"use client";
import type { Profile } from "@/lib/profile";

export type Consent = Pick<Profile, "consent_by" | "guardian_name">;

/** Who agreed to the account: the student (18 or older) or a parent or guardian. */
export default function ConsentFields({ value, onChange }: { value: Consent; onChange: (v: Consent) => void }) {
  return (
    <fieldset className="space-y-1">
      <legend className="font-semibold">Consent</legend>
      <label className="flex items-center gap-2 min-h-11">
        <input type="radio" name="consent" required checked={value.consent_by === "self"} onChange={() => onChange({ consent_by: "self", guardian_name: null })} />
        <span>I am 18 or older</span>
      </label>
      <label className="flex items-center gap-2 min-h-11">
        <input type="radio" name="consent" required checked={value.consent_by === "guardian"} onChange={() => onChange({ ...value, consent_by: "guardian" })} />
        <span>I am under 18 and my parent or guardian agrees to me using this app</span>
      </label>
      {value.consent_by === "guardian" && (
        <label className="block">Parent or guardian’s name
          <input className="input" required maxLength={60} value={value.guardian_name ?? ""} onChange={(e) => onChange({ consent_by: "guardian", guardian_name: e.target.value })} />
        </label>
      )}
    </fieldset>
  );
}
