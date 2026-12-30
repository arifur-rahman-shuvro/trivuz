/* eslint-disable @next/next/no-img-element */
export default function Art({ name, className, eager }: { name: string; className?: string; eager?: boolean }) {
  return <img src={`/brand/${name}.webp`} alt="" className={className} loading={eager ? "eager" : "lazy"} decoding="async" draggable={false} />;
}
