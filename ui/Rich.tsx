"use client";
import { useEffect, useState } from "react";
import katex from "katex";
import { lowData } from "@/lib/lowData";
import { blocks } from "@/lib/blocks";
import { Zoom } from "./Zoom";

function Inline({ text }: { text: string }) {
  return text.split(/(\$[^$\n]+\$)/g).map((part, i) =>
    part.length > 2 && part.startsWith("$") && part.endsWith("$") ? (
      <span key={i} dangerouslySetInnerHTML={{ __html: katex.renderToString(part.slice(1, -1), { throwOnError: false }) }} />
    ) : (part),
  );
}

function Picture({ src, alt }: { src: string; alt: string }) {
  // Decided after mounting, so the server and the browser draw the same thing first.
  const [load, setLoad] = useState<boolean | null>(null);
  const [broken, setBroken] = useState(false);
  useEffect(() => { setLoad(!lowData()); }, []);
  if (broken) return <span className="muted block my-2">Picture could not load{alt && alt !== "figure" ? `: ${alt}` : ""}.</span>;
  if (load) return <Zoom src={src} alt={alt}><img src={src} alt={alt} loading="lazy" decoding="async" onError={() => setBroken(true)} className="block max-w-full rounded-lg my-2" /></Zoom>;
  // A span, not a button: pictures can sit inside an answer button.
  return load === false
    ? <span role="button" tabIndex={0} className="btn my-2" onClick={(e) => { e.stopPropagation(); e.preventDefault(); setLoad(true); }} onKeyDown={(e) => e.key === "Enter" && setLoad(true)}>Load picture</span>
    : null;
}

/** Text with $math$, images and tables. Text is escaped by React; KaTeX runs with trust off. */
export default function Rich({ text }: { text: string }) {
  return (
    <span className="whitespace-pre-wrap" lang={/[\u0980-\u09FF]/.test(text) ? "bn" : undefined}>
      {blocks(text).map((b, i) =>
        b.type === "text" ? <Inline key={i} text={b.text} />
          : b.type === "image" ? <Picture key={i} src={b.src} alt={b.alt} />
          : (
            <span key={i} className="block overflow-x-auto my-2">
              <table className="rich-table">
                <tbody>{b.rows.map((r, y) => <tr key={y}>{r.map((c, x) => <td key={x}><Inline text={c} /></td>)}</tr>)}</tbody>
              </table>
            </span>
          ),
      )}
    </span>
  );
}
