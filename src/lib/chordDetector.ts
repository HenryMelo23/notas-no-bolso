import { midiFrequency } from "./blues";

export type TonePresence = {
  midi: number;
  strength: number;
  present: boolean;
};

// A strummed chord sounds several strings at once, which a single-pitch
// detector cannot describe: it reports one winner. This module asks a different
// question - for each note the chord is supposed to contain, is that note
// actually sounding? - which is answerable while the strings overlap.
//
// Limitation worth stating: the second partial of a string lands on the octave
// above it. When a chord shape contains the same note in two octaves, the lower
// string alone can make the upper one look present. Octave doubling is
// therefore confirmed less reliably than distinct pitch classes.
const RELATIVE_FLOOR = 0.12;
const NOISE_RMS = 0.0005;

function goertzelPower(
  buffer: Float32Array,
  window: Float32Array,
  sampleRate: number,
  frequency: number,
) {
  const coefficient = 2 * Math.cos((2 * Math.PI * frequency) / sampleRate);
  let previous = 0;
  let previous2 = 0;
  for (let i = 0; i < buffer.length; i++) {
    const current =
      buffer[i] * window[i] + coefficient * previous - previous2;
    previous2 = previous;
    previous = current;
  }
  return (
    previous * previous +
    previous2 * previous2 -
    coefficient * previous * previous2
  );
}

const windows = new Map<number, Float32Array>();
function hann(length: number) {
  let window = windows.get(length);
  if (!window) {
    window = Float32Array.from(
      { length },
      (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (length - 1)),
    );
    windows.set(length, window);
  }
  return window;
}

// Strength is relative to the loudest expected note, so the result does not
// depend on how close the microphone is or how hard the chord was strummed.
export function detectChordTones(
  buffer: Float32Array,
  sampleRate: number,
  midis: number[],
  reference = 440,
): TonePresence[] {
  const unique = [...new Set(midis)].sort((a, b) => a - b);
  if (
    !unique.length ||
    !Number.isFinite(sampleRate) ||
    sampleRate <= 0 ||
    buffer.length < 32
  )
    return unique.map((midi) => ({ midi, strength: 0, present: false }));
  let mean = 0;
  for (const value of buffer) mean += value;
  mean /= buffer.length;
  let square = 0;
  for (const value of buffer) square += (value - mean) ** 2;
  const rms = Math.sqrt(square / buffer.length);
  const centered = Float32Array.from(buffer, (value) => value - mean);
  if (!Number.isFinite(rms) || rms < NOISE_RMS)
    return unique.map((midi) => ({ midi, strength: 0, present: false }));
  const window = hann(buffer.length);
  const powers = unique.map((midi) =>
    Math.max(
      0,
      goertzelPower(
        centered,
        window,
        sampleRate,
        midiFrequency(midi, reference),
      ),
    ),
  );
  const strongest = Math.max(...powers);
  if (!(strongest > 0))
    return unique.map((midi) => ({ midi, strength: 0, present: false }));
  return unique.map((midi, i) => {
    const strength = powers[i] / strongest;
    return { midi, strength, present: strength >= RELATIVE_FLOOR };
  });
}

// How much of the chord is audible. The caller decides how much is enough,
// because an open G asks for six strings and an A7 shape for four.
export function chordCoverage(
  buffer: Float32Array,
  sampleRate: number,
  midis: number[],
  reference = 440,
) {
  const tones = detectChordTones(buffer, sampleRate, midis, reference);
  const present = tones.filter((tone) => tone.present).length;
  return {
    tones,
    present,
    total: tones.length,
    ratio: tones.length ? present / tones.length : 0,
  };
}
