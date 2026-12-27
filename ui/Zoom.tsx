"use client";
import { useState, type ReactNode } from "react";

/** Tap a picture to see it full screen. A span with a role, because pictures can sit inside buttons. */
export function Zoom({ src, alt, children }: { src: string; alt: string; children: ReactNode }) {
  // The dialog exists only while open, so an answer button never holds another button.
  const [shown, setShown] = useState(false);
  // Inside an answer button the tap must still choose the answer.
  const open = (e: { target: EventTarget; currentTarget: EventTarget & Element; preventDefault: () => void }) => {
    if (e.currentTarget.parentElement?.closest("button, label, a")) return;
    e.preventDefault();
    setShown(true);
  };
  return (
    <>
      <span role="button" tabIndex={0} aria-label={`Enlarge: ${alt}`} className="block cursor-zoom-in" onClick={open} onKeyDown={(e) => e.key === "Enter" && open(e)}>{children}</span>
      {shown && (
        <dialog ref={(d) => { if (d && !d.open) d.showModal(); }} className="zoom" aria-label={alt} onClose={() => setShown(false)} onClick={(e) => { e.stopPropagation(); setShown(false); }}>
          <img src={src} alt={alt} />
          <button type="button" className="btn">Close</button>
        </dialog>
      )}
    </>
  );
}
