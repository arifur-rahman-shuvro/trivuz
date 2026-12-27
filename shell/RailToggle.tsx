export default function RailToggle({ rail, onClick, what = "sidebar" }: { rail: boolean; onClick: () => void; what?: string }) {
  const label = rail ? `Expand ${what}` : `Collapse ${what}`;
  return (
    <button type="button" className="rail-toggle" onClick={onClick} aria-expanded={!rail} aria-label={label} title={label}>
      <span aria-hidden="true">{rail ? "»" : "«"}</span>{!rail && <span>Collapse</span>}
    </button>
  );
}
