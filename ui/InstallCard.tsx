"use client";
import Icon from "./Icon";
import { useEffect, useState } from "react";

type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
declare global { interface Window { installPrompt?: Prompt | null } }

const HIDE = "install-hidden";

/** Offers to add the app to the home screen. `always` keeps it visible after "Not now" and on browsers without a prompt. */
export default function InstallCard({ always }: { always?: boolean }) {
  const [state, setState] = useState<{ installed: boolean; ios: boolean; prompt: Prompt | null; hidden: boolean } | null>(null);
  useEffect(() => {
    const read = () => {
      let hidden = false;
      try { hidden = localStorage.getItem(HIDE) === "1"; } catch {}
      setState({
        installed: matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true,
        ios: /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Mac") && navigator.maxTouchPoints > 1),
        prompt: window.installPrompt ?? null,
        hidden,
      });
    };
    read();
    window.addEventListener("installchange", read);
    return () => window.removeEventListener("installchange", read);
  }, []);

  if (!state || state.installed || (!always && (state.hidden || (!state.prompt && !state.ios)))) return null;
  return (
    <section className="card space-y-2">
      <h2 className="font-semibold"><Icon name="install" /> Install the app</h2>
      <p className="muted">
        {state.prompt ? "Open ত্রিভুজ from your home screen, full screen like any app."
          : state.ios ? "In Safari, tap Share, then “Add to Home Screen”."
          : "Open your browser menu and choose “Install app” or “Add to Home screen”."}
      </p>
      <div className="flex gap-2">
        {state.prompt && (
          <button className="btn btn-primary flex-1" onClick={async () => {
            await state.prompt!.prompt();
            // A prompt works only once.
            window.installPrompt = null;
            window.dispatchEvent(new Event("installchange"));
          }}>Install</button>
        )}
        {!always && <button className="btn flex-1" onClick={() => {
          try { localStorage.setItem(HIDE, "1"); } catch {}
          setState({ ...state, hidden: true });
        }}>Not now</button>}
      </div>
    </section>
  );
}
