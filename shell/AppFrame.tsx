"use client";
import { usePathname } from "next/navigation";
import Shell from "./Shell";

/** Signed-in student routes. Their header and navigation stay mounted while the page changes. */
const STUDENT = /^\/(?:$|(?:arena|compete|exams|friends|history|inbox|me|notes|onboarding|practice|progress|quests|ranks|revise|rewards|room|session|tournaments)(?:\/|$))/;

export default function AppFrame({ children }: { children: React.ReactNode }) {
  return STUDENT.test(usePathname()) ? <Shell>{children}</Shell> : <>{children}</>;
}
