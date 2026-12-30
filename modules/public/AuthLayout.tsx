import Art from "./Art";
import Brand from "./Brand";
import ThemeToggle from "@/shell/ThemeToggle";

/** Sky backdrop with the art panel beside the form; on phones the art sits above it. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="pub p-auth">
      <Art name="leaves-teal" className="p-leaf p-leaf-l" />
      <Art name="leaves-teal" className="p-leaf p-leaf-r" />
      {[1, 3, 5].map((n) => <Art key={n} name={`crystal-${n}`} className={`p-gem p-gem-${n}`} />)}
      <header className="p-auth-top"><Brand /></header>
      <span className="p-auth-toggle"><ThemeToggle /></span>
      <div className="p-split">
        <section className="p-panel">
          <div className="p-panel-copy">
            <p className="p-panel-title">Every attempt brings you <em>closer.</em></p>
            <ul><li>Practise MCQ by chapter</li><li>Revise your mistakes</li><li>Compete with friends</li></ul>
          </div>
          <div className="p-stage" aria-hidden="true">
            <Art name="auth-building" className="p-stage-building" eager />
            <Art name="auth-trophy" className="p-stage-trophy" eager />
          </div>
          <p className="p-panel-foot">A new standard for academic preparation.</p>
        </section>
        <section className="p-form">{children}</section>
      </div>
      <p className="p-tagline">Learn. Master. Compete.</p>
    </main>
  );
}
