import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = { title: "ত্রিভুজ", description: "SSC and HSC MCQ practice", icons: { icon: "/icon-192.png", apple: "/icon-192.png" } };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

const themeScript = `try{var t=localStorage.getItem("theme")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>{children}</body>
    </html>
  );
}
