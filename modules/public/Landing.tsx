"use client";
import ThemeToggle from "@/shell/ThemeToggle";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FLAGS, SOCIAL } from "@/lib/flags";
import { supabase } from "@/lib/supabase";
import Art from "./Art";
import Brand from "./Brand";
import { Chart, ExamDemo, PracticeDemo, ReviseDemo } from "./Demos";

const LINKS = [["Platform", "platform"], ["Features", "features"], ["How It Works", "how"], ["About", "about"]];
const PILLARS = [["learn", "Learn", "Work through questions chapter by chapter and read why each answer is right."], ["perform", "Perform", "Sit timed mock exams and see exactly where your marks go."], ["compete", "Compete", "Challenge friends, join tournaments and climb the leaderboard."]];
const FEATURES = [
  ["f-bank", "Question Bank", "SSC and HSC MCQs by subject and chapter.", "Pick a subject and chapter, then answer at your own pace with explanations."],
  ["f-practice", "Practice Arena", "Quick sets whenever you have a few minutes.", "Short practice sets, weak-topic drills and daily goals keep you moving."],
  ["f-exam", "Exam Center", "Timed mock exams that feel like the real thing.", "A timer, question map and review marks, followed by a full result."],
  ["f-revise", "Smart Revision", "Your mistakes come back until you know them.", "Wrong answers are saved for you and return for revision."],
  ["f-game", "Gamification", "XP, levels, quests and rewards.", "Earn XP for honest study, finish quests and unlock profile rewards."],
  ["f-arena", "Competitive Arena", "Head-to-head battles with friends.", "Create a room or challenge a friend and answer the same questions."],
  ["f-tournament", "Tournaments", "Scheduled events for everyone.", "Join a tournament when one is open and see your place."],
  ["f-analytics", "Deep Analytics", "Accuracy, speed and progress in one view.", "See your strongest and weakest chapters and how you change over time."],
];
const STEPS = [["s-profile", "Create your account", "Sign up and choose your class and group."], ["s-target", "Practise", "Answer questions and set a daily target."], ["s-growth", "Improve", "Revise mistakes and watch your accuracy."], ["s-trophy", "Compete", "Enter the arena and tournaments."]];
const ARENA = {
  Ranked: { note: "Face another student on the same questions.", rows: [["Player one", "4,820"], ["Player two", "4,750"], ["Player three", "4,620"]] },
  Leaderboard: { note: "XP from study and matches puts you on the board.", rows: [["Player three", "9,100"], ["Player one", "8,750"], ["Player four", "8,300"]] },
  Tournaments: { note: "Timed events with one shared set of questions.", rows: [["Player four", "48 / 50"], ["Player two", "46 / 50"], ["Player one", "45 / 50"]] },
};

export default function Landing() {
  const [menu, setMenu] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [feature, setFeature] = useState<string[] | null>(null);
  const [tab, setTab] = useState<keyof typeof ARENA>("Ranked");
  const rail = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  useEffect(() => { supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session)); }, []);
  useEffect(() => { if (feature) sheet.current?.showModal(); }, [feature]);
  const slide = (dir: number) => rail.current?.scrollBy({ left: dir * rail.current.clientWidth * 0.8, behavior: "smooth" });
  const start = signedIn ? "/" : "/register";
  const startText = signedIn ? "Open app →" : "Start your journey →";

  return (
    <div className="pub p-land">
      <header className="p-nav">
        <Brand />
        <nav className={menu ? "open" : ""} id="p-menu">
          {LINKS.map(([label, id]) => <a key={id} href={`#${id}`} onClick={() => setMenu(false)}>{label}</a>)}
        </nav>
        <div className="p-nav-actions">
          <ThemeToggle />
          {!signedIn && <Link href="/login" className="p-btn p-btn-soft">Log In</Link>}
          <Link href={start} className="p-btn p-btn-main p-nav-start">{signedIn ? "Open app" : "Get Started"}</Link>
          <button type="button" className="p-burger" aria-label="Menu" aria-expanded={menu} aria-controls="p-menu" onClick={() => setMenu(!menu)}>{menu ? "✕" : "☰"}</button>
        </div>
      </header>
      <main>
        <section className="p-hero">
          <Art name="leaves-teal" className="p-leaf p-leaf-l" />
          <Art name="leaves-teal" className="p-leaf p-leaf-r" />
          <div className="p-wrap p-hero-grid">
            <div>
              <p className="p-chip">SSC / HSC · Bangladesh</p>
              <h1>Your potential.<br />Without <em>limits.</em></h1>
              <p className="p-lead">Practise, sit mock exams, revise your mistakes and compete, all in one place.</p>
              <div className="p-cta-row">
                <Link href={start} className="p-btn p-btn-main">{startText}</Link>
                <a href="#platform" className="p-btn p-btn-white">Explore platform</a>
              </div>
            </div>
            <Art name="hero-landing" className="p-hero-art" eager />
          </div>
          <Art name="cloud-bank" className="p-clouds" />
        </section>

        <section id="platform" className="p-sec p-wrap">
          <h2>A Complete Learning Ecosystem</h2>
          <p className="p-lead">Try the samples below.</p>
          <div className="p-rail" ref={rail}>
            <article><h3>Practice</h3><PracticeDemo /></article>
            <article><h3>Exams</h3><ExamDemo /></article>
            <article><h3>Revision</h3><ReviseDemo /></article>
            <article><h3>Analytics</h3><div className="p-demo"><p>Example accuracy</p><Chart /></div></article>
          </div>
          <div className="p-arrows"><button type="button" aria-label="Previous" onClick={() => slide(-1)}>←</button><button type="button" aria-label="Next" onClick={() => slide(1)}>→</button></div>
        </section>

        <section id="about" className="p-sec p-wrap">
          <h2>Learn. Perform. Compete.</h2>
          <div className="p-pillars">
            {PILLARS.map(([art, title, text]) => <article key={art} className="p-card"><Art name={`pillar-${art}`} /><h3>{title}</h3><p>{text}</p></article>)}
          </div>
        </section>

        <section id="features" className="p-sec p-wrap">
          <h2>Everything You Need</h2>
          <ul className="p-checks"><li>Built for SSC and HSC</li><li>Works on your phone</li><li>Tap a card to learn more</li></ul>
          <div className="p-features">
            {FEATURES.map((f) => (
              <button type="button" key={f[0]} className="p-card" onClick={() => setFeature(f)}>
                <Art name={f[0]} /><b>{f[1]}</b><span>{f[2]}</span>
              </button>
            ))}
          </div>
          <dialog ref={sheet} className="p-sheet" onClose={() => setFeature(null)} onClick={(e) => e.target === e.currentTarget && sheet.current?.close()}>
            {feature && (
              <div>
                <Art name={feature[0]} eager /><h3>{feature[1]}</h3><p>{feature[3]}</p>
                <Link href={start} className="p-btn p-btn-main">{startText}</Link>
                <button type="button" className="p-btn p-btn-soft" onClick={() => sheet.current?.close()}>Close</button>
              </div>
            )}
          </dialog>
        </section>

        <section id="how" className="p-sec p-wrap">
          <p className="p-eyebrow">How It Works</p>
          <h2>Your Journey in 4 Simple Steps</h2>
          <ol className="p-how">
            {STEPS.map(([art, title, text], i) => <li key={art} className="p-card"><b className="p-num">{i + 1}</b><Art name={art} /><h3>{title}</h3><p>{text}</p></li>)}
          </ol>
        </section>

        <section className="p-sec p-wrap">
          <h2>Your Progress, Our <em>Priority.</em></h2>
          <p className="p-lead">An example of what your progress page tracks.</p>
          <div className="p-progress">
            <div className="p-card">
              <h3>Performance overview <small>Example</small></h3>
              <div className="p-ring" role="img" aria-label="Example accuracy 92 percent"><span>92%<small>accuracy</small></span></div>
              <Chart />
            </div>
            <div className="p-stats">
              {[["s-accuracy", "Total questions", "1,245"], ["s-streak", "Best streak", "24 days"], ["s-level", "Level", "12"], ["s-xp", "XP", "8,750"]].map(([art, k, v]) => <div key={k} className="p-card"><Art name={art} /><span>{k}</span><b>{v}</b></div>)}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/progress/hero-bars.webp" alt="" className="p-bars" loading="lazy" />
            </div>
          </div>
        </section>

        <section className="p-arena">
          {[2, 4, 6].map((n) => <Art key={n} name={`crystal-${n}`} className={`p-gem p-gem-${n}`} />)}
          <div className="p-wrap">
            <h2>Challenge Yourself. <em>Compete with the Best.</em></h2>
            <div className="p-tabs" role="group" aria-label="Arena">{(Object.keys(ARENA) as (keyof typeof ARENA)[]).map((t) => <button type="button" key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>{t}</button>)}</div>
            <div className="p-arena-grid">
              <Art name="arena-trophy" className="p-arena-art" />
              <div className="p-board">
                <h3>{tab} <small>Example</small></h3>
                <p>{ARENA[tab].note}</p>
                <ol>{ARENA[tab].rows.map(([name, score], i) => <li key={name}><b>{i + 1}</b><Art name={`avatar-${["one", "two", "three", "four"].indexOf(name.split(" ")[1]) + 1}`} /><span>{name}</span><strong>{score}</strong></li>)}</ol>
              </div>
            </div>
            <div className="p-tourney">
              <div><h3>Tournaments</h3><p>Sign in to see which one is open.</p></div>
              <Link href={signedIn ? "/tournaments" : "/login"} className="p-btn p-btn-white">View →</Link>
            </div>
          </div>
        </section>

        <section className="p-final">
          <div className="p-wrap p-final-grid">
            <div>
              <h2>Build your knowledge.<br />Challenge your limits.</h2>
              <Link href={start} className="p-btn p-btn-white">{startText}</Link>
            </div>
            <Art name="cta-scene" />
          </div>
          <Art name="cloud-bank" className="p-clouds" />
        </section>
      </main>

      <footer className="p-foot">
        <div className="p-wrap">
          <Brand />
          <p>Learn. Master. Compete.</p>
          <nav>
            {LINKS.map(([label, id]) => <a key={id} href={`#${id}`}>{label}</a>)}
            {FLAGS.legal && <><Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link></>}
            {SOCIAL.map((s) => <a key={s.name} href={s.url} target="_blank" rel="noreferrer">{s.name}</a>)}
          </nav>
          <small>© {new Date().getFullYear()} Trivuz</small>
        </div>
      </footer>
    </div>
  );
}
