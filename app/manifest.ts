import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return { name: "ত্রিভুজ", short_name: "ত্রিভুজ", start_url: "/", display: "standalone", background_color: "#11121a", theme_color: "#6d4ae0" };
}
