/** A small cup with sparks, drawn for the featured card. */
export default function HeroArt() {
  return (
    <svg className="hero-art" viewBox="0 0 96 96" aria-hidden="true" stroke="#292a38" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M28 18h40v18a20 20 0 0 1-40 0z" fill="#ffcf5c" />
      <path d="M28 24H16v4a14 14 0 0 0 14 14M68 24h12v4a14 14 0 0 1-14 14" fill="none" />
      <path d="M48 56v14" fill="none" /><path d="M34 70h28l4 12H30z" fill="#ffa66d" />
      <path d="M48 25 58 43H38z" fill="#f7dfea" />
      <path d="m82 58 2 6 6 2-6 2-2 6-2-6-6-2 6-2zM13 56l1.6 4.4L19 62l-4.4 1.6L13 68l-1.6-4.4L7 62l4.4-1.6z" fill="#fff" />
    </svg>
  );
}
