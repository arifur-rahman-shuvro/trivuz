export default function RailToggle({ rail, onClick }: { rail: boolean; onClick: () => void }) {
  const label = rail ? "Expand sidebar" : "Collapse sidebar";
  return (
    <button type="button" className="rail-toggle" onClick={onClick} aria-expanded={!rail} aria-label={label} title={label}>
      <span aria-hidden="true">{rail ? "»" : "«"}</span>{!rail && <span>Collapse</span>}
    </button>
  );
}
