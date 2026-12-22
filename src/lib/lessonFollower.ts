import type { PitchResult } from "./pitch";
import { midiFrequency, type Technique } from "./blues";
import { chordToneNames } from "./chords";

export type Feedback =
  "waiting" | "listening" | "correct" | "sustain" | "wrong" | "intonation";
export type FollowResult = {
  advance: boolean;
  feedback: Feedback;
  midi: number | null;
  cents: number;
};

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

// A hammer-on, pull-off or slide sounds a new note without a new pluck, and a
// bend arrives by gliding. These steps therefore may advance while the detector
// still reports the onset that started the phrase.
const LEGATO: Technique[] = ["hammer", "pull", "slide", "bend"];
export const isLegato = (technique?: Technique) =>
  technique !== undefined && LEGATO.includes(technique);

// Only new audio observations enter this state machine. Rendering and animation never advance a lesson.
export class LessonFollower {
  private accepted: number | null = null;
  private acceptedAt = -Infinity;
  private candidate: number | null = null;
  private candidateAt = 0;
  private silenceAt: number | null = null;
  private previousRms = 0;
  private rearmed = false;
  private onset: number | undefined;
  private consumedOnset: number | undefined;
  private ringing = new Map<number, { at: number; rms: number }>();
  reset(onset?: number) {
    this.accepted = null;
    this.candidate = null;
    this.silenceAt = null;
    this.previousRms = 0;
    this.acceptedAt = -Infinity;
    this.rearmed = false;
    // A practice session may start while the microphone is already hearing a
    // ringing string. That old detector event must not become a fresh pluck.
    this.onset = onset;
    this.consumedOnset = onset;
    this.ringing.clear();
  }
  push(
    pitch: PitchResult | null,
    target: number,
    now: number,
    reference = 440,
    onset?: number,
    chord?: string,
    isChordStep = false,
    technique?: Technique,
  ): FollowResult {
    const result = (
      feedback: Feedback,
      midi: number | null = null,
      cents = 0,
      advance = false,
    ): FollowResult => ({ feedback, midi, cents, advance });
    const legato = isLegato(technique);
    if (onset !== undefined) {
      if (!onset) return result("waiting");
      // A legato step keeps listening inside the onset it was played under; the
      // pitch itself has to change, which plain sustain cannot do.
      if (onset === this.consumedOnset && !legato)
        return result("sustain", this.accepted);
      if (onset !== this.onset) {
        this.onset = onset;
        this.candidate = null;
        this.rearmed = true;
      }
    }
    if (!pitch || pitch.clarity < (onset === undefined ? 0.70 : 0.75)) {
      this.candidate = null;
      this.silenceAt ??= now;
      if (now - this.silenceAt >= 140) this.rearmed = true;
      this.previousRms = 0;
      return result("waiting");
    }
    const attack =
      this.previousRms > 0 &&
      pitch.rms > this.previousRms * 1.9 &&
      now - this.acceptedAt > 280;
    this.previousRms = pitch.rms;
    this.silenceAt = null;
    const midi = Math.round(69 + 12 * Math.log2(pitch.frequency / reference));
    const cents =
      1200 * Math.log2(pitch.frequency / midiFrequency(target, reference));

    const noteName = NOTE_NAMES[((midi % 12) + 12) % 12];
    const targetName = NOTE_NAMES[((target % 12) + 12) % 12];
    const tones = (isChordStep && chord) ? chordToneNames(chord) : [];
    const isChordMatch = tones.length > 0 && tones.includes(noteName);
    const isOctaveMatch = noteName === targetName;
    const isTargetMatch = midi === target || (isChordStep && (isOctaveMatch || isChordMatch));

    // The note that started a legato phrase is still ringing underneath it.
    // Hearing it again is sustain, never the arrival of the ligature.
    if (legato && onset !== undefined && onset === this.consumedOnset && !isTargetMatch)
      return result("sustain", this.accepted, cents);

    if (onset === undefined && attack && isTargetMatch) {
      this.rearmed = true;
      this.candidate = null;
    }
    // Dropouts and changes of dominant harmonic do not turn an accepted note into an error.
    for (const [oldMidi, old] of this.ringing) {
      if (now - old.at > 8000) {
        this.ringing.delete(oldMidi);
        continue;
      }
      const relativeCents =
        1200 * Math.log2(pitch.frequency / midiFrequency(oldMidi, reference));
      const isTail =
        Math.abs(relativeCents) < 45 ||
        (pitch.rms <= old.rms * 1.25 &&
          [1200, 1901.955, -1200].some(
            (h) => Math.abs(relativeCents - h) < 30,
          ));
      if (onset === undefined && !isTargetMatch && isTail) {
        this.candidate = null;
        return result("sustain", oldMidi, cents);
      }
    }
    if (midi === this.accepted && !this.rearmed) {
      this.candidate = null;
      return result("sustain", midi, cents);
    }
    if (this.candidate !== midi) {
      this.candidate = midi;
      this.candidateAt = now;
    }
    // A ligature has no attack to mark its arrival, so it is confirmed by
    // holding the new pitch instead of by the onset that preceded it.
    const candidateHold = isTargetMatch
      ? legato
        ? 90
        : onset === undefined
          ? 105
          : 0
      : 180;
    if (now - this.candidateAt < candidateHold)
      return result("listening", midi, cents);
    if (!isTargetMatch) return result("wrong", midi, cents);
    // A bend arrives by gliding and settles under its destination more often
    // than a fretted note does.
    const tolerance = technique === "bend" ? 45 : 25;
    if (Math.abs(cents) > tolerance && !isChordMatch)
      return result("intonation", midi, cents);
    this.accepted = midi;
    this.consumedOnset = onset;
    this.acceptedAt = now;
    this.rearmed = false;
    this.ringing.set(midi, { at: now, rms: pitch.rms });
    this.candidate = null;
    return result("correct", midi, cents, true);
  }
}
