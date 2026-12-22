import { describe, it, expect } from "vitest";
import { chordCoverage, detectChordTones } from "./chordDetector";
import { midiFrequency } from "./blues";

// An open G as the study arranges it: E2/3, A2/2, D3, G3, B3, E4/3.
const G_CHORD = [43, 47, 50, 55, 59, 67];
const C_CHORD = [48, 52, 55, 60, 64];

// A strum is not six simultaneous sine waves. Each string enters a few
// milliseconds after the one above it, carries its own partials and decays.
function strum(
  midis: number[],
  sampleRate: number,
  length = 8192,
  spreadMs = 12,
  gain = 0.08,
) {
  const signal = new Float32Array(length);
  midis.forEach((midi, index) => {
    const frequency = midiFrequency(midi);
    const start = Math.round((index * spreadMs * sampleRate) / 1000);
    for (let i = start; i < length; i++) {
      const t = (i - start) / sampleRate;
      const decay = Math.exp(-t * 1.6);
      signal[i] +=
        gain *
        decay *
        (Math.sin(2 * Math.PI * frequency * t) +
          0.35 * Math.sin(4 * Math.PI * frequency * t) +
          0.18 * Math.sin(6 * Math.PI * frequency * t) +
          0.08 * Math.sin(8 * Math.PI * frequency * t));
    }
  });
  return signal;
}

describe("polyphonic chord verification", () => {
  it.each([44100, 48000])("hears every string of a strummed G at %i Hz", (rate) => {
    const coverage = chordCoverage(strum(G_CHORD, rate), rate, G_CHORD);
    expect(coverage.total).toBe(6);
    expect(coverage.present).toBe(6);
    expect(coverage.ratio).toBe(1);
  });
  it.each([44100, 48000])(
    "does not report a full chord when one string is plucked at %i Hz",
    (rate) => {
      const single = strum([43], rate);
      const tones = detectChordTones(single, rate, G_CHORD);
      const present = (midi: number) =>
        tones.find((tone) => tone.midi === midi)!.present;
      // G2 alone cannot stand in for the notes that give the chord its quality.
      expect(present(47)).toBe(false);
      expect(present(50)).toBe(false);
      expect(present(59)).toBe(false);
      expect(tones.filter((tone) => tone.present).length).toBeLessThan(4);
    },
  );
  it("separates a strummed C from the G it is not", () => {
    const rate = 48000;
    const asG = chordCoverage(strum(G_CHORD, rate), rate, G_CHORD).ratio;
    const asC = chordCoverage(strum(C_CHORD, rate), rate, G_CHORD).ratio;
    expect(asG).toBeGreaterThan(asC);
    expect(asC).toBeLessThan(0.7);
  });
  it("reports nothing for silence and for an empty chord", () => {
    const rate = 48000;
    expect(chordCoverage(new Float32Array(8192), rate, G_CHORD).present).toBe(0);
    expect(chordCoverage(strum(G_CHORD, rate), rate, []).total).toBe(0);
  });
  it("is independent of how loudly the chord was strummed", () => {
    const rate = 48000;
    const quiet = chordCoverage(strum(G_CHORD, rate, 8192, 12, 0.01), rate, G_CHORD);
    const loud = chordCoverage(strum(G_CHORD, rate, 8192, 12, 0.3), rate, G_CHORD);
    expect(quiet.present).toBe(loud.present);
  });
});
