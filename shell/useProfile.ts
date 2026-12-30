"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { signupProfile } from "@/lib/signup";
import { PROFILE_COLUMNS, type Profile } from "@/lib/profile";

/** Loads the signed-in profile, sending visitors to the welcome page or log in and new students to onboarding. */
export function useProfile() {
  const router = useRouter();
  const [me, setMe] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) return router.replace(location.pathname === "/" ? "/welcome" : "/login");
      const { data: p, error } = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", data.session.user.id).single();
      if (!live) return;
      if (error) return setError(error.message);
      let profile = p as unknown as Profile;
      // Finish a registration that had to wait for the email to be confirmed.
      const pending = !profile.level && profile.role === "student" ? signupProfile(data.session.user.user_metadata) : null;
      if (pending) {
        const { error } = await supabase.from("profiles").update(pending).eq("id", profile.id);
        if (!live) return;
        if (!error) profile = { ...profile, ...pending };
      }
      if (!profile.level && profile.role === "student" && location.pathname !== "/onboarding") router.replace("/onboarding");
      else setMe(profile);
    })();
    return () => { live = false; };
  }, [router]);
  return { me, error };
}
