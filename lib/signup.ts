export const GROUPS = ["Science", "Humanities", "Business Studies"];

export type SignupProfile = { level: "SSC" | "HSC"; group_name: string | null; consent_by: "self" | "guardian" };

/** The academic details typed at registration, kept in the account's metadata until the first
    sign-in can write them to the profile. Null when anything required is missing or wrong. */
export function signupProfile(meta: Record<string, unknown> | undefined): SignupProfile | null {
  const level = meta?.level, consent = meta?.consent_by;
  if (level !== "SSC" && level !== "HSC") return null;
  if (consent !== "self" && consent !== "guardian") return null;
  const group = typeof meta?.group_name === "string" && GROUPS.includes(meta.group_name) ? meta.group_name : null;
  return { level, group_name: group, consent_by: consent };
}
