import katex from "katex";
import { blocks } from "@/lib/blocks";

function Inline({ text }: { text: string }) {
  return text.split(/(\$[^$\n]+\$)/g).map((part, i) =>
    part.length > 2 && part.startsWith("$") && part.endsWith("$") ? (
      <span key={i} dangerouslySetInnerHTML={{ __html: katex.renderToString(part.slice(1, -1), { throwOnError: false }) }} />
    ) : (part),
  );
}

/** Text with $math$, images and tables. Text is escaped by React; KaTeX runs with trust off. */
export default function Rich({ text }: { text: string }) {
  return (
    <span className="whitespace-pre-wrap">
      {blocks(text).map((b, i) =>
        b.type === "text" ? <Inline key={i} text={b.text} />
          : b.type === "image" ? <img key={i} src={b.src} alt={b.alt} loading="lazy" className="block max-w-full rounded-lg my-2" />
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
