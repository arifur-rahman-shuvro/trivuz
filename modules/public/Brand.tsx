import Link from "next/link";
import { useId } from "react";

export function Mark({ size = 40 }: { size?: number }) {
  // Unique per copy: a gradient defined inside a hidden logo would not paint the visible one.
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#2f5bea" /><stop offset=".55" stopColor="#5c24f3" /><stop offset="1" stopColor="#9b6bff" /></linearGradient></defs>
      <path fill={`url(#${id})`} fillRule="evenodd" d="M18.8 6.5c2.3-4 8.1-4 10.4 0l15.6 27c2.3 4-.6 9-5.2 9H8.400c-4.6 0-7.500-5-5.200-9zM24 16.500 15 32.500h18z" />
    </svg>
  );
}

export default function Brand({ size = 34, stacked = false }: { size?: number; stacked?: boolean }) {
  return (
    <Link href="/welcome" className={`p-brand${stacked ? " p-brand-stack" : ""}`}>
      <Mark size={stacked ? size * 1.7 : size} /><span lang="bn" style={{ fontSize: size * 0.85 }}>ত্রিভুজ</span>
    </Link>
  );
}
