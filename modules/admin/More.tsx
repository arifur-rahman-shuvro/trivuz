"use client";
import Link from "next/link";
import AdminShell from "@/shell/AdminShell";
import { useMe } from "@/shell/Shell";
import { ADMIN_LINKS } from "@/shell/adminNav";
import { can } from "@/lib/roles";

function More() {
  const me = useMe();
  const links = ADMIN_LINKS.filter((l) => can(me.role, l.perm));
  return (
    <>
      <h1 className="text-2xl font-bold">All sections</h1>
      {[...new Set(links.map((l) => l.group))].map((group) => (
        <section key={group} className="card">
          <h2 className="muted uppercase text-xs font-semibold">{group}</h2>
          {links.filter((l) => l.group === group).map((l) => <Link key={l.href} href={l.href} className="flex justify-between items-center min-h-11 font-medium"><span>{l.label}</span><span aria-hidden="true">›</span></Link>)}
        </section>
      ))}
    </>
  );
}

export default function Page() {
  return <AdminShell><More /></AdminShell>;
}
