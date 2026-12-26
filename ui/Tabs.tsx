/** A row of tabs; arrow keys move between them. */
export default function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: readonly T[]; value: T; onChange: (t: T) => void; label: string }) {
  return (
    <div className="flex gap-1" role="tablist" aria-label={label} onKeyDown={(e) => {
      const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!step) return;
      const next = tabs[(tabs.indexOf(value) + step + tabs.length) % tabs.length];
      onChange(next);
      (e.currentTarget.children[tabs.indexOf(next)] as HTMLElement).focus();
    }}>
      {tabs.map((t) => <button key={t} role="tab" aria-selected={value === t} tabIndex={value === t ? 0 : -1} className={`btn flex-1 min-w-0 !px-1 text-sm ${value === t ? "chip-on" : ""}`} onClick={() => onChange(t)}>{t}</button>)}
    </div>
  );
}
