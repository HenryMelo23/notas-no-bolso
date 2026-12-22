import { STRINGS, STRING_NAMES } from "./blues";

// Strings are listed the way the rest of the app numbers them: index 0 is the
// 1st string (the thinnest, highest) and index 5 is the 6th (the lowest).
// Pitches are MIDI numbers, which is the unit the tuner and the lessons share.
export type GuitarTuning = {
  id: string;
  name: string;
  strings: number[];
  // A whole-instrument shift, kept apart from the per-string pitches so that
  // "a semitone down" stays one idea instead of six rewritten notes.
  centsOffset: number;
  hint: string;
};

export const TUNING_PRESETS: GuitarTuning[] = [
  {
    id: "standard",
    name: "Padrão",
    strings: STRINGS,
    centsOffset: 0,
    hint: "E A D G B E · a afinação de todas as aulas",
  },
  {
    id: "quarter-down",
    name: "1/4 de tom abaixo",
    strings: STRINGS,
    centsOffset: -50,
    hint: "Entre o padrão e meio tom abaixo",
  },
  {
    id: "half-down",
    name: "Meio tom abaixo",
    strings: STRINGS,
    centsOffset: -100,
    hint: "Eb Ab Db Gb Bb Eb · alivia a tensão das cordas",
  },
  {
    id: "whole-down",
    name: "Um tom abaixo",
    strings: STRINGS,
    centsOffset: -200,
    hint: "D G C F A D · som mais grave e grosso",
  },
  {
    id: "drop-d",
    name: "Drop D",
    strings: [64, 59, 55, 50, 45, 38],
    centsOffset: 0,
    hint: "D A D G B E · só a 6ª corda desce um tom",
  },
  {
    id: "dadgad",
    name: "DADGAD",
    strings: [62, 57, 55, 50, 45, 38],
    centsOffset: 0,
    hint: "D A D G A D · afinação modal, soa suspenso",
  },
  {
    id: "open-g",
    name: "Open G",
    strings: [62, 59, 55, 50, 43, 38],
    centsOffset: 0,
    hint: "D G D G B D · as cordas soltas já formam Sol",
  },
];

export const STANDARD_TUNING = TUNING_PRESETS[0];

export const tuningById = (id: string) =>
  TUNING_PRESETS.find((tuning) => tuning.id === id) ?? STANDARD_TUNING;

const PT_NOTES = [
  "Dó", "Dó#", "Ré", "Ré#", "Mi", "Fá",
  "Fá#", "Sol", "Sol#", "Lá", "Lá#", "Si",
];
export const noteNamePt = (midi: number) =>
  PT_NOTES[((midi % 12) + 12) % 12];

// Standard tuning has names a beginner already hears in lessons ("Mi grave").
// Any other tuning is named from its actual pitches instead.
export function stringName(tuning: GuitarTuning, string: number) {
  const standard = tuning.strings.every((midi, i) => midi === STRINGS[i]);
  return standard
    ? STRING_NAMES[string - 1]
    : noteNamePt(tuning.strings[string - 1]);
}
