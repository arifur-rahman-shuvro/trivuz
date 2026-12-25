import { read } from "./prefs";

const TONES = { right: [660, 880], wrong: [220, 160], win: [523, 659, 784, 1047] };
const BUZZ = { right: 30, wrong: [60, 60, 60], win: [40, 40, 40, 40, 120] };
let audio: AudioContext | undefined;

/** A short sound and vibration, each only if the student turned it on. */
export function feedback(kind: keyof typeof TONES) {
  if (read("haptics") === "1") navigator.vibrate?.(BUZZ[kind]);
  if (read("sound") !== "1") return;
  try {
    audio ??= new AudioContext();
    void audio.resume();
    TONES[kind].forEach((hz, i) => {
      const tone = audio!.createOscillator(), volume = audio!.createGain(), at = audio!.currentTime + i * 0.09;
      tone.frequency.value = hz;
      volume.gain.setValueAtTime(0.12, at);
      volume.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
      tone.connect(volume).connect(audio!.destination);
      tone.start(at);
      tone.stop(at + 0.17);
    });
  } catch {}
}
