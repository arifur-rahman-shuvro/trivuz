import "./globals.css";
import "./look.css";
import "./home.css";
import "./practice.css";
import "./compete.css";
import "./progress.css";
import "./exam.css";
import "./revise.css";
import "./three.css";
import "./quests.css";
import "./play.css";
import "./myspace.css";
import "./dark.generated.css";
import "./dark.css";
import OfflineSync from "@/ui/OfflineSync";
import ErrorReport from "@/ui/ErrorReport";
import AppFrame from "@/shell/AppFrame";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = { title: "ত্রিভুজ", description: "SSC and HSC MCQ practice", icons: { icon: "/icon-192.png", apple: "/icon-192.png" }, appleWebApp: { capable: true, title: "ত্রিভুজ" } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#5b46d9" };

const themeScript = `try{var t=localStorage.getItem("theme")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");t=t==="light"?"light":"dark";var d=document.documentElement.dataset;d.theme=t;d.accent=localStorage.getItem("accent")||"violet";d.textSize=localStorage.getItem("textSize")||"";var bg={"":["home/bg-top","home-top"],practice:["practice/bg-top","sky-top"],revise:["revise/bg","revise"],compete:["compete/hero","compete"]}[location.pathname.slice(1)];if(bg){var l=document.createElement("link");l.rel="preload";l.as="image";l.fetchPriority="high";l.href=t==="dark"?"/dark/"+bg[1]+".webp":"/"+bg[0]+".webp";document.head.appendChild(l)}if(t==="dark")document.querySelector('meta[name="theme-color"]')?.setAttribute("content","#080a26")}catch(e){}`;
// Runs before the app loads, because the browser may offer installation that early.
const pwaScript = `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.installPrompt=e;dispatchEvent(new Event("installchange"))});addEventListener("appinstalled",function(){window.installPrompt=null;dispatchEvent(new Event("installchange"))});if("serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").catch(function(){})`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /><script dangerouslySetInnerHTML={{ __html: pwaScript }} /></head>
      <body><ErrorReport /><OfflineSync /><AppFrame>{children}</AppFrame></body>
    </html>
  );
}
