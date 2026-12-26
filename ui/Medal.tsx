import Icon from "./Icon";

const COLOUR = { gold: "#d99a06", silver: "#8d99ae", bronze: "#b0703c" };
export default function Medal({ kind }: { kind: keyof typeof COLOUR }) {
  return <span style={{ color: COLOUR[kind] }}><Icon name="medal" size={20} label={`${kind} medal`} /></span>;
}
