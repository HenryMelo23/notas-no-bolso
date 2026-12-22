import { describe, it, expect } from "vitest";
import { STRINGS, midiFrequency, pitchLabel } from "./blues";
import {
  TUNING_PRESETS,
  noteNamePt,
  stringName,
  tuningById,
} from "./tunings";
import { TuningCoach } from "./tuningCoach";

describe("alternative tunings", () => {
  it("spells each preset the way a guitarist names it", () => {
    const spelling = (id: string) =>
      // Printed low string first, the order these names are spoken in.
      [...tuningById(id).strings]
        .reverse()
        .map((midi) => pitchLabel(midi).replace(/\d+$/, ""))
        .join(" ");
    expect(spelling("standard")).toBe("E A D G B E");
    expect(spelling("drop-d")).toBe("D A D G B E");
    expect(spelling("dadgad")).toBe("D A D G A D");
    expect(spelling("open-g")).toBe("D G D G B D");
    expect(tuningById("nao-existe").id).toBe("standard");
  });
  it("keeps every preset to six strings and shifts whole-instrument presets only", () => {
    for (const preset of TUNING_PRESETS) {
      expect(preset.strings, preset.id).toHaveLength(6);
      // Listed from the 1st string down, so pitches descend.
      for (let i = 1; i < 6; i++)
        expect(preset.strings[i], preset.id).toBeLessThan(preset.strings[i - 1]);
      if (preset.centsOffset !== 0) expect(preset.strings).toEqual(STRINGS);
    }
    expect(new Set(TUNING_PRESETS.map((p) => p.id)).size).toBe(
      TUNING_PRESETS.length,
    );
  });
  it("names strings from their real pitch outside standard tuning", () => {
    expect(stringName(tuningById("standard"), 6)).toBe("Mi grave");
    expect(stringName(tuningById("drop-d"), 6)).toBe("Ré");
    // A whole-instrument shift keeps the familiar names.
    expect(stringName(tuningById("half-down"), 6)).toBe("Mi grave");
    expect(noteNamePt(38)).toBe("Ré");
  });
  it("checks the lowered sixth string of Drop D and rejects the standard one", () => {
    const dropD = tuningById("drop-d");
    const coach = new TuningCoach();
    const observe = (midi: number, from: number) => {
      let state;
      for (let i = 0; i < 30; i++)
        state = coach.observe(
          { frequency: midiFrequency(midi), rms: 0.1, clarity: 0.9 },
          from + i * 50,
          false,
          440,
          dropD.centsOffset,
          dropD.strings,
        );
      return state!;
    };
    // The coach starts on the 6th string, which Drop D tunes to D2 (38).
    expect(observe(38, 0).checked).toContain(6);
    const strict = new TuningCoach();
    let state;
    for (let i = 0; i < 30; i++)
      state = strict.observe(
        { frequency: midiFrequency(40), rms: 0.1, clarity: 0.9 },
        i * 50,
        false,
        440,
        dropD.centsOffset,
        dropD.strings,
      );
    // E2 is a whole tone above the target, so it cannot confirm the string.
    expect(state!.checked).not.toContain(6);
  });
  it("moves the target by the preset's cents without renaming the string", () => {
    const half = tuningById("half-down");
    expect(half.centsOffset).toBe(-100);
    const target =
      midiFrequency(half.strings[5], 440) * 2 ** (half.centsOffset / 1200);
    expect(target).toBeCloseTo(midiFrequency(39, 440), 4);
  });
});
