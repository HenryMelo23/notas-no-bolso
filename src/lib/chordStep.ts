import { STRINGS } from "./blues";
import { voicings } from "./repertoire";

// A chord study stores one step per chord, named but not spelled out: its
// target pitch is only a placeholder. The shape drawn on the diagram is what
// should actually sound, so that is what the audio is compared against.
export function chordMidis(chord?: string) {
  const positions = chord ? voicings[chord] : undefined;
  if (!positions) return [];
  return [
    ...new Set(positions.map(([string, fret]) => STRINGS[string - 1] + fret)),
  ].sort((a, b) => a - b);
}

// Six strings rarely all speak on a beginner's strum. Asking for most of the
// shape accepts a real chord without accepting one ringing string.
export const MIN_CHORD_RATIO = 0.6;
