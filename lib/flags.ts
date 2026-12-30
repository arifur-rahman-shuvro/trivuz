/** Features that are built but hidden until their other half exists. Flip to true to show them. */
export const FLAGS = {
  google: false, // needs Google sign-in enabled in Supabase, and full_name read by handle_new_user
  legal: false, // needs the Terms and Privacy text in modules/public/Legal.tsx
  institution: false, // stored in sign-up metadata only; a list and verification need a database table
};
/** Real social accounts only, e.g. { name: "YouTube", url: "https://…" }. */
export const SOCIAL: { name: string; url: string }[] = [];
