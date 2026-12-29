import { createClient } from "@supabase/supabase-js";

// The database answers SESSION_REVOKED once this account has signed in somewhere else.
const watched: typeof fetch = async (input, init) => {
  const res = await fetch(input, init);
  if (res.status === 401 && typeof window !== "undefined" && (await res.clone().text()).includes("SESSION_REVOKED")) {
    await supabase.auth.signOut({ scope: "local" });
    window.location.replace("/login?ended=1");
  }
  return res;
};

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_KEY!,
  { global: { fetch: watched } },
);

export async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}
