import katex from "katex";

/** Plain text with $inline math$. Text is escaped by React; KaTeX runs with trust off. */
export default function Rich({ text }: { text: string }) {
  return (
    <span className="whitespace-pre-wrap">
      {text.split(/(\$[^$\n]+\$)/g).map((part, i) =>
        part.length > 2 && part.startsWith("$") && part.endsWith("$") ? (
          <span key={i} dangerouslySetInnerHTML={{ __html: katex.renderToString(part.slice(1, -1), { throwOnError: false }) }} />
        ) : (part),
      )}
    </span>
  );
}
