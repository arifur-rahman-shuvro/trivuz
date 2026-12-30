import { notFound } from "next/navigation";
import { FLAGS } from "@/lib/flags";
import Brand from "./Brand";

/** Write the approved text here, then turn FLAGS.legal on. Until then these pages do not exist. */
const TEXT = { terms: "", privacy: "" };

export default function Legal({ page }: { page: keyof typeof TEXT }) {
  if (!FLAGS.legal || !TEXT[page]) notFound();
  return (
    <main className="pub p-legal">
      <Brand />
      <h1>{page === "terms" ? "Terms of Use" : "Privacy Policy"}</h1>
      <div style={{ whiteSpace: "pre-wrap" }}>{TEXT[page]}</div>
    </main>
  );
}
