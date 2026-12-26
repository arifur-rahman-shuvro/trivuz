import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  const icon = (s: number, purpose: "any" | "maskable") => ({ src: `/icon-${s}.png`, sizes: `${s}x${s}`, type: "image/png", purpose });
  return {
    id: "/", name: "ত্রিভুজ", short_name: "ত্রিভুজ", description: "SSC and HSC MCQ practice", start_url: "/", scope: "/",
    display: "standalone", background_color: "#11121a", theme_color: "#6d4ae0", categories: ["education"],
    icons: [icon(192, "any"), icon(512, "any"), icon(512, "maskable")],
    shortcuts: [["Practice", "/practice"], ["Revision", "/revise"], ["Arena", "/arena"]].map(([name, url]) => ({ name, url, icons: [icon(192, "any")] })),
  };
}
