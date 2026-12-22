import { describe, expect, it } from "vitest";
import { midiFrequency, noteMidi } from "./blues";
import { detectPitch } from "./pitch";
import { TRANSCRIPTIONS } from "./transcriptions";

describe("transcriptions made from audio", () => {
  it.each(TRANSCRIPTIONS)("$id fills every 4/4 bar with playable notes", (lesson) => {
    const bars = new Map<number, number>();
    for (const note of lesson.notes) {
      bars.set(note.bar, (bars.get(note.bar) ?? 0) + note.beats!);
      expect(note.string).toBeGreaterThanOrEqual(1);
      expect(note.string).toBeLessThanOrEqual(6);
      expect(note.fret).toBeGreaterThanOrEqual(0);
      expect(note.fret).toBeLessThanOrEqual(19);
      expect(note.finger).toBeGreaterThanOrEqual(note.fret ? 1 : 0);
      expect(note.finger).toBeLessThanOrEqual(note.fret ? 4 : 0);
    }
    for (const [bar, beats] of bars) expect(beats, `compasso ${bar}`).toBeCloseTo(4, 5);
    let next = 0;
    for (const section of lesson.sections!) {
      expect(section.start).toBe(next);
      next = section.end + 1;
    }
    expect(next).toBe(lesson.notes.length);
  });

  it("starts the Fases 5 theme over the open high E", () => {
    const opening = TRANSCRIPTIONS[0].notes.slice(0, 8).map(noteMidi);
    expect(opening).toEqual([57, 64, 77, 64, 76, 64, 72, 64]);
  });

  it("only asks for pitches the microphone can recognize", () => {
    for (const sampleRate of [44100, 48000]) {
      for (const midi of new Set(TRANSCRIPTIONS.flatMap((l) => l.notes.map(noteMidi)))) {
        const frequency = midiFrequency(midi);
        const buffer = Float32Array.from(
          { length: 4096 },
          (_, i) =>
            0.15 * Math.sin((2 * Math.PI * frequency * i) / sampleRate) +
            0.03 * Math.sin((4 * Math.PI * frequency * i) / sampleRate),
        );
        const detected = detectPitch(buffer, sampleRate);
        expect(detected, `midi ${midi}`).not.toBeNull();
        expect(Math.abs(1200 * Math.log2(detected!.frequency / frequency))).toBeLessThan(3);
      }
    }
  });
});
