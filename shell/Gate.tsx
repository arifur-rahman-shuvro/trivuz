"use client";
import { useMe } from "./Shell";
import { can, type Perm } from "@/lib/roles";

/** Keeps an admin page from roles that may not open it. The database checks again on every request. */
export default function Gate({ children, perm = "staff" }: { children: React.ReactNode; perm?: Perm }) {
  return can(useMe().role, perm) ? <>{children}</> : <p className="error">Your role cannot open this page.</p>;
}
