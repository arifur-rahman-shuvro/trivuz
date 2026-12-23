"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { PROFILE_COLUMNS, type Profile } from "@/lib/profile";

/** Loads the signed-in profile, sending visitors to log in and new students to onboarding. */
export function useProfile() {
  const router = useRouter();
  const [me, setMe] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) return router.replace("/login");
      const { data: p, error } = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", data.session.user.id).single();
      if (!live) return;
      if (error) return setError(error.message);
      const profile = p as unknown as Profile;
      if (!profile.level && profile.role === "student" && location.pathname !== "/onboarding") router.replace("/onboarding");
      else setMe(profile);
    })();
    return () => { live = false; };
  }, [router]);
  return { me, error };
}
