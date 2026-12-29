const PATHS = {
  back: "M19 12H5M11 6l-6 6 6 6", next: "M5 12h14M13 6l6 6-6 6", close: "M6 6l12 12M18 6 6 18", tick: "m5 12.500 4.500 4.500L19 7.500", plus: "M12 5v14M5 12h14", minus: "M5 12h14", chev: "m9 5 7 7-7 7",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3.500 2", redo: "M20 12a8 8 0 1 1-2.6-5.9M19 3v5h-5", flag: "M6 21V4h11l-2 4 2 4H6", star: "m12 3 2.7 5.6 6.1.900-4.4 4.3 1 6.1-5.4-2.900-5.4 2.900 1-6.1L3.2 9.500l6.1-.900z",
  sheet: "M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7", book: "M3 5c3-1.500 6-1.500 9 .500 3-2 6-2 9-.500v14c-3-1.500-6-1.500-9 .500-3-2-6-2-9-.500zM12 5.500v14", play: "M7 4.500v15L20 12z",
} as const;
export type ExamIconName = keyof typeof PATHS;

export default function ExamIcon({ name, size = 22, fill = false }: { name: ExamIconName; size?: number; fill?: boolean }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>;
}
