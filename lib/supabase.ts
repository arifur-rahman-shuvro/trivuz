import { createClient } from "@supabase/supabase-js";

/** "Remember me" unticked keeps the sign-in only until the browser is closed. */
export function rememberMe(keep: boolean) {
  try { localStorage.setItem("remember", keep ? "1" : "0"); } catch {}
}
const sessionStore = {
  getItem: (k: string) => sessionStorage.getItem(k) ?? localStorage.getItem(k),
  setItem: (k: string, v: string) => {
    const brief = localStorage.getItem("remember") === "0";
    (brief ? sessionStorage : localStorage).setItem(k, v);
    (brief ? localStorage : sessionStorage).removeItem(k);
  },
  removeItem: (k: string) => { sessionStorage.removeItem(k); localStorage.removeItem(k); },
};

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_KEY!,
  typeof window === "undefined" ? undefined : { auth: { storage: sessionStore } },
);

export async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}
