import Link from "next/link";

export default function Back({ title, to = "/practice" }: { title: string; to?: string }) {
  return (
    <div className="pp-back">
      <Link href={to} aria-label="Back">←</Link>
      <h1>{title}</h1>
    </div>
  );
}
