"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [["/admin", "Curriculum"], ["/admin/import", "Add"], ["/admin/questions", "Questions"], ["/admin/reports", "Reports"]] as const;

export default function AdminTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Question bank" className="grid grid-cols-4 gap-1">
      {LINKS.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={`btn !px-1 text-sm ${path === href ? "chip-on" : ""}`}>{label}</Link>)}
    </nav>
  );
}
