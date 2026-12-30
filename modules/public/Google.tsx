"use client";
import { FLAGS } from "@/lib/flags";
import { supabase } from "@/lib/supabase";

export default function Google({ onError }: { onError: (m: string) => void }) {
  if (!FLAGS.google) return null;
  return (
    <>
      <button type="button" className="p-btn p-btn-soft" onClick={async () => {
        const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin } });
        if (error) onError(error.message);
      }}><b aria-hidden="true">G</b> Continue with Google</button>
      <p className="p-or"><span>OR</span></p>
    </>
  );
}
