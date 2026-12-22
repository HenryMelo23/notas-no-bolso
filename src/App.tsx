import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  CircleHelp,
  ExternalLink,
  GraduationCap,
  Guitar,
  Headphones,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  X,
  Moon,
  Sun,
  Repeat2,
  Youtube,
  Search,
  Timer,
  Music2,
} from "lucide-react";
import {
  FINGERS,
  STRINGS,
  STRING_NAMES,
  midiFrequency,
  noteMidi,
  pitchLabel,
  possiblePositions,
  type BluesLesson,
} from "./lib/blues";
import { LESSONS, lessonSections, voicings } from "./lib/repertoire";
import { ChordBox } from "./ChordBox";
import { CURRICULUM_MODULES, type CourseModule } from "./lib/curriculum";
import { LessonFollower, type FollowResult } from "./lib/lessonFollower";
import { MIN_CHORD_RATIO, chordMidis } from "./lib/chordStep";
import { useTuner } from "./hooks/useTuner";
import { Capacitor } from "@capacitor/core";
import { App as NativeApp } from "@capacitor/app";
import { TuningCoach } from "./lib/tuningCoach";
import { TUNING_PRESETS, stringName, tuningById } from "./lib/tunings";

type View = "practice" | "library" | "tuner" | "modules";
type Session = FollowResult & { index: number; complete: boolean };
const beatFractions: [beats: number, short: string][] = [
  [1 / 6, "1/6"],
  [0.25, "1/4"],
  [1 / 3, "1/3"],
  [0.5, "1/2"],
  [0.75, "3/4"],
];
const beatShortLabel = (beats = 1) =>
  beatFractions.find(([value]) => Math.abs(value - beats) < 0.001)?.[1] ??
  String(beats).replace(".", ",");
const beatLabel = (beats = 1) =>
  beats === 0.5
    ? "meio tempo"
    : beats < 1
      ? `${beatShortLabel(beats)} de tempo`
      : `${beatShortLabel(beats)} ${beats === 1 ? "tempo" : "tempos"}`;
const initialSession = (): Session => ({
  index: 0,
  complete: false,
  advance: false,
  feedback: "waiting",
  midi: null,
  cents: 0,
});
function readProgress(): Record<string, number> {
  try {
    const value = JSON.parse(
      localStorage.getItem("blues-notebook-progress") ?? "{}",
    );
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(
      Object.entries(value).filter(
        (entry): entry is [string, number] =>
          typeof entry[1] === "number" &&
          Number.isFinite(entry[1]) &&
          entry[1] >= 0 &&
          entry[1] <= 100,
      ),
    );
  } catch {
    return {};
  }
}
function writeProgress(value: Record<string, number>) {
  try {
    localStorage.setItem("blues-notebook-progress", JSON.stringify(value));
  } catch {
    /* Practice still works when storage is unavailable. */
  }
}
function readCurriculumProgress(): Record<string, number[]> {
  try {
    const value = JSON.parse(
      localStorage.getItem("notas-curriculum-progress") ?? "{}",
    );
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(
      Object.entries(value).flatMap(([id, steps]) => {
        if (!Array.isArray(steps)) return [];
        const valid = steps.filter(
          (step): step is number =>
            typeof step === "number" && Number.isInteger(step) && step >= 0,
        );
        return [[id, [...new Set(valid)]]];
      }),
    );
  } catch {
    return {};
  }
}
function writeCurriculumProgress(value: Record<string, number[]>) {
  try {
    localStorage.setItem("notas-curriculum-progress", JSON.stringify(value));
  } catch {
    /* Modules remain usable when storage is unavailable. */
  }
}

export function App() {
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem("notas-theme") === "dark";
    } catch {
      return false;
    }
  });
  const [search, setSearch] = useState("");
  const [range, setRange] = useState({
    start: 0,
    end: LESSONS[0].notes.length - 1,
  });
  const [loop, setLoop] = useState(false);
  const [laps, setLaps] = useState(0);
  const [view, setView] = useState<View>("practice");
  const viewHistory = useRef<View[]>(["practice"]);
  const [selectedModuleId, setSelectedModuleId] = useState(
    CURRICULUM_MODULES[0].id,
  );
  const [curriculumProgress, setCurriculumProgress] = useState(
    readCurriculumProgress,
  );
  const [lessonId, setLessonId] = useState(LESSONS[0].id);
  const [session, setSession] = useState(initialSession);
  const sessionRef = useRef(session);
  const [combo, setCombo] = useState(0);
  const [running, setRunning] = useState(false);
  const [help, setHelp] = useState<"tab" | "lesson" | "audio" | null>(null);
  const [device, setDevice] = useState("");
  const [reference, setReference] = useState(440);
  // One choice covers both ideas: which pitches the six strings are tuned to,
  // and whether the whole instrument is shifted. `offset` stays derived from it,
  // so every cents calculation below is unchanged.
  const [tuningId, setTuningId] = useState("standard");
  const activeTuning = useMemo(() => tuningById(tuningId), [tuningId]);
  const offset = activeTuning.centsOffset;
  // The library's studies are written for standard tuning, so anything else is
  // for checking the instrument, not for practising against the tablature.
  const isStandardTuning = activeTuning.id === "standard";
  const guide = useRef(new TuningCoach());
  const [tuning, setTuning] = useState(() => guide.current.snapshot());
  const [autoTuning, setAutoTuning] = useState(true);
  const tuningString = tuning.string;
  const checked = tuning.checked;
  const [keyInfo, setKeyInfo] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [tuningCelebration, setTuningCelebration] = useState(false);
  const [tuningRecommendation, setTuningRecommendation] = useState(LESSONS[0]);
  const [progress, setProgress] = useState(readProgress);
  const [demo, setDemo] = useState(false);
  const demoContext = useRef<AudioContext | null>(null);
  const demoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const follower = useRef(new LessonFollower());
  const consumedSample = useRef(0);
  // One strum may only be spent once, however many frames still hear it ring.
  const strumOnset = useRef<number | undefined>(undefined);
  const runToken = useRef(0);
  const tuner = useTuner();
  const lesson = LESSONS.find((l) => l.id === lessonId)!;
  const selectedModule =
    CURRICULUM_MODULES.find((item) => item.id === selectedModuleId) ??
    CURRICULUM_MODULES[0];
  const sections = useMemo(() => lessonSections(lesson), [lesson]);
  const noteOptions = useMemo(
    () =>
      lesson.notes.map((_, i) => (
        <option key={i} value={i}>
          {i + 1}
        </option>
      )),
    [lesson],
  );
  const activeSection = sections.find(
    (s) => session.index >= s.start && session.index <= s.end,
  )!;
  const total = range.end - range.start + 1;
  const fullRange = range.start === 0 && range.end === lesson.notes.length - 1;
  const neckStart = Math.max(1, lesson.notes[session.index].fret - 3);
  const neckFrets = [0, neckStart, neckStart + 1, neckStart + 2, neckStart + 3];
  const current = lesson.notes[session.index];
  const wrong = session.feedback === "wrong";
  const possible =
    wrong && session.midi !== null ? possiblePositions(session.midi) : [];
  const practiceProgress = session.complete
    ? 100
    : ((session.index - range.start) / total) * 100;
  const tuningFrequency =
    midiFrequency(activeTuning.strings[tuningString - 1], reference) *
    2 ** (offset / 1200);
  const fresh =
    tuner.pitch &&
    tuner.pitch.clarity >= 0.70 &&
    !tuning.waitingNext &&
    !tuning.complete;
  const cents = tuner.pitch
    ? 1200 * Math.log2(tuner.pitch.frequency / tuningFrequency)
    : null;
  const nearTarget = cents !== null && Math.abs(cents) <= 100;
  const centered = fresh && cents !== null && Math.abs(cents) <= 5;
  const lastCheckedString =
    tuning.checked[tuning.checked.length - 1] ?? tuningString;
  const tuningMessage = !tuner.isListening
    ? "Ative o microfone"
    : tuning.complete
      ? "Seis cordas conferidas!"
      : tuning.waitingNext
        ? `Agora, toque a ${tuningString}ª corda solta`
        : !fresh
          ? "Toque a corda solta"
          : !nearTarget
            ? "Confira a corda selecionada"
            : centered
              ? "No ponto!"
              : cents! > 0
                ? "Afrouxe um pouquinho"
                : "Aperte um pouquinho";

  function publish(next: Session) {
    sessionRef.current = next;
    setSession(next);
  }
  function stopDemo() {
    if (demoTimer.current) clearTimeout(demoTimer.current);
    demoTimer.current = null;
    if (demoContext.current) void demoContext.current.close();
    demoContext.current = null;
    setDemo(false);
  }
  function rememberView(next: View) {
    if (viewHistory.current[viewHistory.current.length - 1] !== next)
      viewHistory.current.push(next);
  }
  function scrollToTop() {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }
  function pause() {
    runToken.current++;
    setRunning(false);
  }
  function go(next: View) {
    rememberView(next);
    pause();
    stopDemo();
    setView(next);
    scrollToTop();
    if (next === "tuner" && !tuner.isListening && !tuner.starting)
      void tuner.start(device);
  }
  function goBack() {
    if (viewHistory.current.length > 1) viewHistory.current.pop();
    const previous = viewHistory.current[viewHistory.current.length - 1] ?? "practice";
    pause();
    stopDemo();
    setView(previous);
    scrollToTop();
    if (previous === "tuner" && !tuner.isListening && !tuner.starting)
      void tuner.start(device);
  }
  function reset(index = range.start) {
    pause();
    stopDemo();
    follower.current.reset();
    publish({ ...initialSession(), index });
    setLaps(0);
    setCombo(0);
  }
  function selectLesson(id: string) {
    reset(0);
    setRange({
      start: 0,
      end: LESSONS.find((l) => l.id === id)!.notes.length - 1,
    });
    setLessonId(id);
    rememberView("practice");
    setView("practice");
    scrollToTop();
  }
  function toggleModuleStep(module: CourseModule, stepIndex: number) {
    setCurriculumProgress((old) => {
      const current = new Set(old[module.id] ?? []);
      if (current.has(stepIndex)) current.delete(stepIndex);
      else current.add(stepIndex);
      const next = { ...old, [module.id]: [...current].sort((a, b) => a - b) };
      writeCurriculumProgress(next);
      return next;
    });
  }
  function changeRange(start: number, end: number) {
    const from = Math.max(0, Math.min(lesson.notes.length - 1, start));
    const to = Math.max(from, Math.min(lesson.notes.length - 1, end));
    setRange({ start: from, end: to });
    reset(from);
  }
  function pauseForRecording() {
    pause();
    stopDemo();
    tuner.stop();
  }
  useEffect(() => {
    scrollToTop();
  }, [view, lessonId]);
  useEffect(() => {
    if (!tuning.checked.length) return;
    setTuningCelebration(true);
    const timer = window.setTimeout(() => setTuningCelebration(false), 900);
    return () => window.clearTimeout(timer);
  }, [tuning.checked.length]);
  useEffect(() => {
    if (!tuning.complete) return;
    const options = LESSONS.filter((item) => item.id !== lesson.id);
    setTuningRecommendation(options[Math.floor(Math.random() * options.length)] ?? LESSONS[0]);
  }, [tuning.complete, lesson]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", dark ? "#191b1d" : "#f9f9f6");
    try {
      localStorage.setItem("notas-theme", dark ? "dark" : "light");
    } catch {
      /* Optional preference. */
    }
  }, [dark]);
  useEffect(() => {
    const suspend = () => {
      if (document.hidden && !tuner.isStarting()) {
        pause();
        stopDemo();
        tuner.stop();
      }
    };
    document.addEventListener("visibilitychange", suspend);
    return () => document.removeEventListener("visibilitychange", suspend);
  }, [tuner.stop, tuner.isStarting]);
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const listeners = [
      NativeApp.addListener("appStateChange", ({ isActive }) => {
        if (!isActive && !tuner.isStarting()) {
          pause();
          stopDemo();
          tuner.stop();
        }
      }),
      NativeApp.addListener("backButton", () => {
        if (help) setHelp(null);
        else if (viewHistory.current.length > 1) goBack();
        else {
          pauseForRecording();
          void NativeApp.minimizeApp();
        }
      }),
    ];
    return () =>
      listeners.forEach((listener) => {
        void listener.then((handle) => handle.remove());
      });
  }, [view, help, tuner.stop, tuner.isStarting]);
  async function togglePractice() {
    if (running) {
      pause();
      return;
    }
    stopDemo();
    const token = ++runToken.current;
    const ready = tuner.isListening || (await tuner.start(device));
    if (ready && runToken.current === token) {
      follower.current.reset(tuner.practiceOnset);
      strumOnset.current = tuner.practiceOnset;
      publish({ ...sessionRef.current, feedback: "waiting", midi: null });
      setRunning(true);
    }
  }
  async function preview(all = false) {
    pause();
    stopDemo();
    tuner.stop();
    const audio = new AudioContext();
    demoContext.current = audio;
    setDemo(true);
    await audio.resume();
    if (demoContext.current !== audio) return;
    const notes = all
      ? lesson.notes.slice(
          session.index,
          Math.min(activeSection.end + 1, range.end + 1),
        )
      : [current];
    const beatSeconds = 60 / (lesson.bpm ?? 92);
    const countIn = all ? (lesson.meter === "3/4" ? 3 : 4) : 0;
    let elapsed = countIn * beatSeconds;
    for (let beat = 0; beat < countIn; beat++) {
      const click = audio.createOscillator();
      const clickGain = audio.createGain();
      const start = audio.currentTime + beat * beatSeconds;
      click.type = "square";
      click.frequency.value = beat === 0 ? 1320 : 980;
      clickGain.gain.setValueAtTime(0.055, start);
      clickGain.gain.exponentialRampToValueAtTime(0.001, start + 0.045);
      click.connect(clickGain).connect(audio.destination);
      click.start(start);
      click.stop(start + 0.05);
    }
    for (const note of notes) {
      const start = audio.currentTime + elapsed;
      const duration = beatSeconds * (note.beats ?? 1);
      const frequency = midiFrequency(noteMidi(note), reference);
      [
        [1, 0.095, "triangle"],
        [2, 0.027, "sine"],
        [3, 0.012, "sine"],
      ].forEach(([harmonic, volume, type]) => {
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.type = type as OscillatorType;
        oscillator.frequency.value = frequency * Number(harmonic);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(Number(volume), start + 0.012);
        gain.gain.exponentialRampToValueAtTime(
          0.0001,
          start + Math.max(0.18, Math.min(duration * 0.92, 1.4)),
        );
        oscillator.connect(gain).connect(audio.destination);
        oscillator.start(start);
        oscillator.stop(start + Math.max(0.2, Math.min(duration, 1.45)));
      });
      elapsed += duration;
    }
    demoTimer.current = setTimeout(stopDemo, elapsed * 1000 + 300);
  }
  useEffect(
    () => () => {
      runToken.current++;
      if (demoTimer.current) clearTimeout(demoTimer.current);
      if (demoContext.current) void demoContext.current.close();
    },
    [],
  );

  useEffect(() => {
    if (consumedSample.current === tuner.sampleId) return;
    consumedSample.current = tuner.sampleId;
    if (
      !running ||
      view !== "practice" ||
      !tuner.isListening ||
      sessionRef.current.complete ||
      demo
    )
      return;
    const before = sessionRef.current;
    const currentTabNote = lesson.notes[before.index];
    // Only a real chord lesson accepts any chord tone or octave. A long melody
    // note is still one pitch: accepting its octave let an overtone of a ringing
    // string satisfy the step, which read as the same note being counted twice.
    const isChordStep = lesson.kind === "Acordes";
    // A chord step is meant to be strummed, so the whole shape is verified at
    // once against the samples. Arpeggiating it still works: the follower below
    // handles one note at a time.
    const expected = isChordStep ? chordMidis(currentTabNote?.chord) : [];
    const coverage =
      expected.length > 1 && tuner.measureChord
        ? tuner.measureChord(expected, reference)
        : null;
    const strummed =
      coverage !== null &&
      coverage.ratio >= MIN_CHORD_RATIO &&
      Boolean(tuner.practiceOnset) &&
      tuner.practiceOnset !== strumOnset.current;
    const result: FollowResult = strummed
      ? { advance: true, feedback: "correct", midi: expected[0], cents: 0 }
      : follower.current.push(
          tuner.practicePitch,
          noteMidi(currentTabNote),
          tuner.at,
          reference,
          tuner.practiceOnset,
          currentTabNote?.chord,
          isChordStep,
          currentTabNote?.technique,
        );
    if (strummed) {
      strumOnset.current = tuner.practiceOnset;
      // The follower measured single notes up to here; realign it so the
      // ringing chord is not read as the next step's pluck.
      follower.current.reset(tuner.practiceOnset);
    }
    const reachedEnd = result.advance && before.index === range.end;
    const complete = reachedEnd && !loop;
    const index =
      reachedEnd && loop
        ? range.start
        : result.advance && !complete
          ? before.index + 1
          : before.index;
    publish({ ...result, index, complete });
    if (result.advance) setCombo((c) => c + 1);
    else if (result.feedback === "wrong") setCombo(0);
    if (reachedEnd) setLaps((old) => old + 1);
    if (result.advance && fullRange) {
      const value = reachedEnd
        ? 100
        : Math.round((index / lesson.notes.length) * 100);
      setProgress((old) => {
        const next = {
          ...old,
          [lesson.id]: Math.max(old[lesson.id] ?? 0, value),
        };
        writeProgress(next);
        return next;
      });
    }
    if (complete) setRunning(false);
  }, [
    tuner.sampleId,
    tuner.practicePitch,
    tuner.practiceOnset,
    tuner.at,
    tuner.isListening,
    running,
    view,
    lesson,
    reference,
    demo,
    range,
    loop,
    fullRange,
  ]);

  useEffect(() => {
    if (view !== "tuner" || !tuner.isListening) return;
    const next = guide.current.observe(
      tuner.rawPitch,
      tuner.at,
      autoTuning,
      reference,
      offset,
      activeTuning.strings,
    );
    setTuning((old) =>
      old.string === next.string &&
      old.waitingNext === next.waitingNext &&
      old.complete === next.complete &&
      old.checked.join(",") === next.checked.join(",")
        ? old
        : next,
    );
  }, [
    view,
    tuner.rawPitch,
    tuner.at,
    tuner.isListening,
    autoTuning,
    reference,
    offset,
    activeTuning,
  ]);

  const feedback = session.complete
    ? fullRange
      ? "Você tocou a música inteira!"
      : "Você concluiu o trecho escolhido!"
    : !running
      ? "A música começa com uma nota."
      : session.feedback === "sustain"
        ? "Acertou. Deixe soar e toque a próxima."
        : session.feedback === "correct"
          ? "Isso! Vamos para a próxima nota."
          : wrong
            ? `Ouvi ${pitchLabel(session.midi!)}. Vamos tentar ${pitchLabel(noteMidi(current))}.`
            : session.feedback === "intonation"
              ? "Quase! Confira a pressão do dedo e a afinação."
              : "Estou ouvindo. Toque quando quiser.";
  const buddyPracticeMessage = session.complete
    ? "Mandou bem! Agora toque de novo e perceba como a frase respira."
    : wrong
      ? "Quase. Olhe a corda e a casa que piscaram; eu espero sua próxima tentativa."
      : !running
        ? "Eu mostro a corda, a casa e o dedo. Ouça a nota e toque sem pressa."
        : session.feedback === "correct"
          ? "Boa! A próxima nota já está esperando."
          : session.feedback === "sustain"
            ? "Essa nota ainda está cantando. O próximo ataque é que vale."
            : lesson.kind === "Blues"
              ? "Sinta o balanço: grave, resposta e espaço. Blues também é conversa."
              : "Estou ouvindo. Deixe a frase soar e siga quando estiver pronto.";

  return (
    <div className="notebook">
      <header className="topbar">
        <button className="brand" onClick={() => go("practice")}>
          <Guitar size={28} />
          <span>
            Notas<span className="brand-script">no Bolso</span>
          </span>
        </button>
        <nav aria-label="Menu principal">
          <button
            className={view === "practice" ? "selected" : ""}
            onClick={() => go("practice")}
          >
            <Play size={16} />
            Praticar
          </button>
          <button
            className={view === "library" ? "selected" : ""}
            onClick={() => go("library")}
          >
            <BookOpen size={16} />
            Biblioteca
          </button>
          <button
            className={view === "tuner" ? "selected" : ""}
            onClick={() => go("tuner")}
          >
            <SlidersHorizontal size={16} />
            Afinador
          </button>
          <button
            className={view === "modules" ? "selected" : ""}
            onClick={() => go("modules")}
          >
            <GraduationCap size={16} />
            Módulos
          </button>
        </nav>
        <div className="header-tools">
          <button
            className="icon-button"
            title={dark ? "Modo claro" : "Modo escuro"}
            aria-label={dark ? "Modo claro" : "Modo escuro"}
            onClick={() => setDark((v) => !v)}
          >
            {dark ? <Sun size={21} /> : <Moon size={21} />}
          </button>
          <button
            className="icon-button help-button"
            title="Ajuda"
            aria-label="Ajuda"
            onClick={() => setHelp("tab")}
          >
            <CircleHelp size={22} />
          </button>
        </div>
      </header>

      <main>
        {view === "practice" && (
          <>
            <div className="page-heading">
              <div>
                <span className="eyebrow">
                  {lesson.level ? lesson.level.toUpperCase() : "CADERNO DE BLUES"} /{" "}
                  MÚSICA {LESSONS.indexOf(lesson) + 1}
                </span>
                <h1>{lesson.title}</h1>
                <p>{lesson.subtitle}</p>
                <div className="song-facts" aria-label="Informações da música">
                  <span><Timer size={15} /> {lesson.bpm ?? 92} bpm</span>
                  <span><Music2 size={15} /> {lesson.meter ?? "4/4"}</span>
                  <span>{lesson.kind ?? "Estudo"}</span>
                  {lesson.level && <span>{lesson.level}</span>}
                </div>
                <button
                  className="text-button song-key-button"
                  aria-expanded={keyInfo}
                  onClick={() => setKeyInfo((v) => !v)}
                >
                  <Guitar size={17} /> Tom da música: {lesson.key}{" "}
                  <CircleHelp size={16} />
                </button>
                {keyInfo && (
                  <div className="song-key-info">
                    <strong>Tom: {lesson.key} · Afinação padrão</strong>
                    <p>
                      O tom vem das notas e dos acordes que você toca nas casas.
                      Mantenha as cordas soltas em Mi, Lá, Ré, Sol, Si, Mi; não
                      é preciso mudar a afinação para este arranjo.
                    </p>
                    <p>
                      Acordes do estudo:{" "}
                      {[...new Set(lesson.notes.map((n) => n.chord))].join(
                        " · ",
                      )}
                    </p>
                    {lesson.tuningNote && <p>{lesson.tuningNote}</p>}
                  </div>
                )}
                {lesson.youtube && (
                  <a
                    className="recording-link"
                    href={lesson.youtube}
                    target="_blank"
                    rel="noreferrer"
                    onClick={pauseForRecording}
                  >
                    <Youtube size={18} /> Ouvir gravação · {lesson.recording}
                  </a>
                )}
              </div>
              <span className="hand-note">
                Uma nota de cada vez.
                <br />
                No seu tempo.
              </span>
            </div>
            <details className="practice-range">
              <summary>
                <Repeat2 size={18} /> Trecho de prática{" "}
                <span>
                  {fullRange
                    ? "Estudo inteiro"
                    : `Notas ${range.start + 1} a ${range.end + 1}`}
                  {laps > 0 ? ` · ${laps} volta(s)` : ""}
                </span>
              </summary>
              <div className="range-controls">
                <label>
                  Da parte
                  <select
                    aria-label="Da parte"
                    value={sections.findIndex(
                      (s) => range.start >= s.start && range.start <= s.end,
                    )}
                    onChange={(e) => {
                      const s = sections[Number(e.target.value)];
                      changeRange(s.start, Math.max(s.end, range.end));
                    }}
                  >
                    {sections.map((s, i) => (
                      <option key={s.title} value={i}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Até a parte
                  <select
                    aria-label="Até a parte"
                    value={sections.findIndex(
                      (s) => range.end >= s.start && range.end <= s.end,
                    )}
                    onChange={(e) => {
                      const s = sections[Number(e.target.value)];
                      changeRange(Math.min(range.start, s.start), s.end);
                    }}
                  >
                    {sections.map((s, i) => (
                      <option key={s.title} value={i}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Nota inicial
                  <select
                    aria-label="Nota inicial"
                    value={range.start}
                    onChange={(e) =>
                      changeRange(Number(e.target.value), range.end)
                    }
                  >
                    {noteOptions}
                  </select>
                </label>
                <label>
                  Nota final
                  <select
                    aria-label="Nota final"
                    value={range.end}
                    onChange={(e) =>
                      changeRange(
                        Math.min(range.start, Number(e.target.value)),
                        Number(e.target.value),
                      )
                    }
                  >
                    {noteOptions}
                  </select>
                </label>
                <label className="loop-toggle">
                  <input
                    type="checkbox"
                    checked={loop}
                    onChange={(e) => setLoop(e.target.checked)}
                  />{" "}
                  Repetir trecho
                </label>
                <button
                  className="text-button"
                  onClick={() => changeRange(0, lesson.notes.length - 1)}
                >
                  Estudo inteiro <RotateCcw size={16} />
                </button>
              </div>
            </details>
            <div className="section-strip" aria-label="Partes do estudo">
              {sections.map((s) => (
                <button
                  key={s.title}
                  className={activeSection === s ? "active" : ""}
                  aria-pressed={range.start === s.start && range.end === s.end}
                  onClick={() => changeRange(s.start, s.end)}
                >
                  {s.title}
                </button>
              ))}
            </div>
            <div className="practice-grid">
              <section
                className="lesson-paper"
                aria-label="Treino de tablatura"
              >
                <div className="lesson-toolbar">
                  <span>
                    <b>{current.chord}</b> · {activeSection.title}
                  </span>
                  <span>
                    {lesson.artist ? "Bloco" : "Compasso"} {current.bar} /{" "}
                    {lesson.notes[lesson.notes.length - 1].bar}
                  </span>
                  <button
                    className="icon-button"
                    title="Ler a tablatura"
                    aria-label="Ler a tablatura"
                    onClick={() => setHelp("tab")}
                  >
                    <CircleHelp size={18} />
                  </button>
                </div>
                <div className="tab-caption">
                  <span className="pencil-label">
                    {session.complete ? "Feito!" : "Toque esta nota"}{" "}
                    <span>↓</span>
                  </span>
                  <span className="tab-legend">número = casa</span>
                </div>
                <div className="mobile-cue">
                  {current.string}ª corda ·{" "}
                  {current.fret === 0
                    ? "solta"
                    : `casa ${current.fret} · dedo ${current.finger}`}
                </div>
                <div
                  className="tab-window"
                  role="img"
                  aria-label={`Tablatura: corda ${current.string}, casa ${current.fret}, ${FINGERS[current.finger]}`}
                >
                  <div className="tab-target" />
                  {STRINGS.map((_, stringIndex) => (
                    <div
                      className={`tab-string ${wrong && possible.some((p) => p.string === stringIndex + 1) ? "wrong-string" : ""}`}
                      key={stringIndex}
                      data-string={stringIndex + 1}
                    >
                      <span className="tab-string-name">
                        {["e", "B", "G", "D", "A", "E"][stringIndex]}
                        <small>{stringIndex + 1}</small>
                      </span>
                      {Array.from({ length: 8 }, (_, i) => {
                        const note =
                          session.index + i <= range.end
                            ? lesson.notes[session.index + i]
                            : undefined;
                        return (
                          <span
                            className={`tab-cell ${i === 0 ? "current" : ""}`}
                            key={i}
                          >
                            {note?.string === stringIndex + 1 && (
                              <b
                                key={`${session.index}-${i}`}
                                className={i === 0 ? "note-dot" : "future-note"}
                              >
                                {note.fret}
                              </b>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  ))}
                </div>
                <div className="rhythm-row" aria-label="Duração das próximas notas">
                  <span>ritmo</span>
                  {Array.from({ length: 8 }, (_, i) => {
                    const note =
                      session.index + i <= range.end
                        ? lesson.notes[session.index + i]
                        : undefined;
                    return (
                      <small className={i === 0 ? "current" : ""} key={i}>
                        {note ? beatShortLabel(note.beats) : ""}
                      </small>
                    );
                  })}
                </div>
                <div className="tab-footer">
                  <span>↑ corda fina &nbsp; · &nbsp; ↓ corda grossa</span>
                  <span>
                    {session.complete ? total : session.index - range.start} /{" "}
                    {total} notas
                  </span>
                </div>
                <div
                  className="lesson-feedback"
                  data-feedback={session.feedback}
                  aria-live="polite"
                >
                  <span className={`feedback-icon ${wrong ? "wrong" : ""}`}>
                    {wrong ? (
                      <X />
                    ) : session.complete ||
                      session.feedback === "sustain" ||
                      session.feedback === "correct" ? (
                      <Check />
                    ) : (
                      <Headphones />
                    )}
                  </span>
                  <div>
                    <strong>{feedback}</strong>
                    <p>
                      {wrong
                        ? possible.length === 1
                          ? `Posição possível: corda ${possible[0].string}, casa ${possible[0].fret}.`
                          : "Esse som existe em mais de uma corda. As posições possíveis piscam em vermelho."
                        : session.feedback === "sustain" &&
                            session.midi === noteMidi(current)
                          ? "Para repetir a nota, abafe por um instante e dedilhe novamente."
                          : session.feedback === "intonation"
                            ? "Não gire a tarraxa com a casa pressionada. Confira a corda solta no afinador."
                            : "Sem contagem regressiva. Sem perder pontos."}
                    </p>
                  </div>
                </div>
                <div className="practice-actions">
                  <button
                    className="primary"
                    disabled={tuner.starting || session.complete}
                    onClick={togglePractice}
                  >
                    {running ? <Pause size={18} /> : <Mic size={18} />}{" "}
                    {tuner.starting
                      ? "Abrindo microfone…"
                      : running
                        ? "Pausar"
                        : "Começar a tocar"}
                  </button>
                  <button
                    className="secondary"
                    onClick={() => (demo ? stopDemo() : void preview(true))}
                  >
                    {demo ? <Pause size={17} /> : <Volume2 size={17} />}{" "}
                    {demo ? "Parar exemplo" : "Ouvir trecho"}
                  </button>
                  <button
                    className="icon-button"
                    title="Recomeçar estudo"
                    aria-label="Recomeçar estudo"
                    onClick={() => reset()}
                  >
                    <RotateCcw size={20} />
                  </button>
                </div>
                <div
                  className="progress-line"
                  role="progressbar"
                  aria-label="Progresso do estudo"
                  aria-valuenow={Math.round(practiceProgress)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <span style={{ width: `${practiceProgress}%` }} />
                </div>
              </section>
              <aside className="coach">
                <div className="coach-top">
                  <span className="eyebrow">SUA PRÓXIMA NOTA</span>
                  <button
                    className="icon-button"
                    title="Ouvir esta nota"
                    aria-label="Ouvir esta nota"
                    onClick={() => void preview()}
                  >
                    <Volume2 size={19} />
                  </button>
                </div>
                {lesson.kind === "Acordes" || (lesson.kind !== "Dedilhado" && Boolean(current?.beats && current?.beats >= 2)) ? (
                  <ChordBox chord={current?.chord || ""} positions={voicings[current?.chord || ""] || []} />
                ) : (
                  <>
                    <div className="instruction-number">
                      <strong>
                        {current.string}
                        <small>ª</small>
                      </strong>
                      <div>
                        corda<span>{STRING_NAMES[current.string - 1]}</span>
                      </div>
                    </div>
                    <dl className="finger-directions">
                      <div>
                        <dt>Casa</dt>
                        <dd>{current.fret === 0 ? "0 · solta" : current.fret}</dd>
                      </div>
                      <div>
                        <dt>Dedo</dt>
                        <dd>
                          {current.fret === 0
                            ? "Nenhum"
                            : `${current.finger} · ${FINGERS[current.finger]}`}
                        </dd>
                      </div>
                      <div>
                        <dt>Som esperado</dt>
                        <dd>{pitchLabel(noteMidi(current))}</dd>
                      </div>
                      <div>
                        <dt>Duração</dt>
                        <dd>{beatLabel(current.beats)}</dd>
                      </div>
                    </dl>
                    <div
                      className="mini-neck"
                      aria-label="Posição do dedo no braço"
                    >
                      {[1, 2, 3, 4, 5, 6].map((s) => (
                        <div key={s}>
                          <small>{s}</small>
                          {neckFrets.map((f) => (
                            <span key={f}>
                              {s === current.string && f === current.fret ? (
                                <b>{current.finger || "○"}</b>
                              ) : null}
                            </span>
                          ))}
                        </div>
                      ))}
                      <footer>
                        {neckFrets.map((f) => (
                          <span key={f}>{f === 0 ? "solta" : f}</span>
                        ))}
                      </footer>
                    </div>
                  </>
                )}
                <button
                  className="text-button"
                  onClick={() => setHelp("lesson")}
                >
                  <Sparkles size={17} /> Um conselho para esta música{" "}
                  <ChevronRight size={15} />
                </button>
              </aside>
            </div>
            <div className="under-practice">
              <div className="buddy-coach practice-buddy">
                <img
                  className="buddy"
                  src="./blues-buddy.svg"
                  alt="Mascote violão do Notas no Bolso"
                />
                <div className="buddy-bubble" role="status" aria-live="polite">
                  <strong>
                    Bluesinho
                    {combo > 1 && <span style={{ color: "var(--primary-color, #d44638)", marginLeft: "0.5rem" }}>· {combo} acertos seguidos! 🔥</span>}
                  </strong>
                  <span>{buddyPracticeMessage}</span>
                </div>
              </div>
              <p className="hand-note">
                Errar faz parte.
                <br />A próxima tentativa é sua.
              </p>
              <div className="tuning-reminder">
                <Guitar size={24} />
                <div>
                  <strong>
                    {checked.length === 6 && isStandardTuning
                      ? "Seis cordas conferidas."
                      : "Seu violão está afinado?"}
                  </strong>
                  <p>{activeTuning.hint}</p>
                </div>
                <button className="text-button" onClick={() => go("tuner")}>
                  Conferir <ArrowRight size={17} />
                </button>
              </div>
            </div>
            {session.complete && (
              <div className="completion" role="status">
                <Check />
                <strong>
                  {fullRange
                      ? "Música concluída. Agora ela tem começo, meio e fim!"
                    : "Trecho concluído. Mais uma volta?"}
                </strong>
                <button className="secondary" onClick={() => reset()}>
                  Repetir trecho <Repeat2 size={18} />
                </button>
                <button
                  className="secondary"
                  onClick={() =>
                    selectLesson(
                      LESSONS[(LESSONS.indexOf(lesson) + 1) % LESSONS.length].id,
                    )
                  }
                >
                  Próxima música <ArrowRight size={18} />
                </button>
              </div>
            )}
          </>
        )}

        {view === "library" && (
          <>
            <div className="page-heading">
              <div>
                <span className="eyebrow">SEU REPERTÓRIO</span>
                <h1>Aprenda tocando músicas de verdade.</h1>
                <p>
                  Comece por 5 melodias conhecidas e avance para blues e repertório,
                  corda por corda.
                </p>
              </div>
              <img
                className="library-buddy"
                src="./blues-buddy.svg"
                alt="Violão de blues desenhado"
              />
            </div>
            <label className="library-search">
              <Search size={20} />
              <input
                aria-label="Buscar música ou artista"
                placeholder="Música ou artista"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <div className="lesson-list">
              {LESSONS.filter((item) =>
                `${item.title} ${item.artist ?? ""} ${item.level ?? ""}`
                  .toLocaleLowerCase()
                  .includes(search.toLocaleLowerCase()),
              ).map((item) => (
                <article key={item.id}>
                  <span className="lesson-index">
                    {String(LESSONS.indexOf(item) + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h2>{item.title}</h2>
                    <p>{item.subtitle}</p>
                    <small>
                      {item.level ?? "Estudo"} · {item.kind ?? "Bloco"} ·{" "}
                      {item.notes.length} notas · {item.key} · {item.bpm ?? 92} bpm ·{" "}
                      {lessonSections(item).length} frases
                    </small>
                  </div>
                  <div className="library-progress">
                    {progress[item.id] === 100 ? (
                      <Check size={22} />
                    ) : (
                      <span>{progress[item.id] ?? 0}%</span>
                    )}
                    <small>praticado</small>
                  </div>
                  <button
                    className="secondary"
                    onClick={() => selectLesson(item.id)}
                  >
                    Praticar <ArrowRight size={18} />
                  </button>
                  <div className="library-links">
                    {item.source && (
                      <a
                        href={item.source}
                        target="_blank"
                        rel="noreferrer"
                        onClick={pauseForRecording}
                      >
                        {item.artist
                          ? "Cifra de referência"
                          : "Referência didática"}
                      </a>
                    )}
                    {item.youtube && (
                      <a
                        href={item.youtube}
                        target="_blank"
                        rel="noreferrer"
                        onClick={pauseForRecording}
                      >
                        <Youtube size={16} /> Ouvir gravação
                      </a>
                    )}
                  </div>
                </article>
              ))}
              {!LESSONS.some((item) =>
                `${item.title} ${item.artist ?? ""} ${item.level ?? ""}`
                  .toLocaleLowerCase()
                  .includes(search.toLocaleLowerCase()),
              ) && <p>Nenhuma música encontrada.</p>}
            </div>
          </>
        )}

        {view === "modules" && (
          <>
            <div className="page-heading module-heading">
              <div>
                <span className="eyebrow">TRILHA DE ESTUDO</span>
                <h1>Aprenda com o violão na mão.</h1>
                <p>
                  Escolha qualquer módulo. Cada etapa mistura uma ideia curta,
                  uma missão prática e uma música para experimentar.
                </p>
              </div>
              <div className="buddy-coach module-buddy" role="status">
                <img src="./blues-buddy.svg" alt="Mascote violão do Notas no Bolso" />
                <div className="buddy-bubble">
                  <strong>Bluesinho</strong>
                  <span>Você pode começar por onde sua curiosidade estiver.</span>
                </div>
              </div>
            </div>
            <div className="module-layout">
              <aside className="module-picker" aria-label="Escolher módulo">
                <div className="module-picker-title">
                  <span className="eyebrow">CAMINHOS ABERTOS</span>
                  <strong>{CURRICULUM_MODULES.length} módulos</strong>
                </div>
                {CURRICULUM_MODULES.map((item, index) => {
                  const done = curriculumProgress[item.id]?.length ?? 0;
                  return (
                    <button
                      key={item.id}
                      className={item.id === selectedModule.id ? "selected" : ""}
                      aria-pressed={item.id === selectedModule.id}
                      onClick={() => setSelectedModuleId(item.id)}
                    >
                      <span className="module-number">{String(index + 1).padStart(2, "0")}</span>
                      <span>
                        <small>{item.level}</small>
                        <b>{item.title}</b>
                        <em>{done}/{item.steps.length} missões</em>
                      </span>
                      <ChevronRight size={17} />
                    </button>
                  );
                })}
              </aside>
              <section className="module-detail" aria-labelledby="module-title">
                <span className="eyebrow">{selectedModule.eyebrow}</span>
                <div className="module-detail-heading">
                  <div>
                    <h2 id="module-title">{selectedModule.title}</h2>
                    <p>{selectedModule.description}</p>
                  </div>
                  <span className="module-level">{selectedModule.level}</span>
                </div>
                <div className="module-why">
                  <strong>Por que isso importa?</strong>
                  <p>{selectedModule.why}</p>
                </div>
                <div className="module-step-list">
                  {selectedModule.steps.map((step, index) => {
                    const done = curriculumProgress[selectedModule.id]?.includes(index) ?? false;
                    return (
                      <article className={`module-step ${done ? "done" : ""}`} key={step.title}>
                        <span className="module-step-number">{String(index + 1).padStart(2, "0")}</span>
                        <div>
                          <div className="module-step-title">
                            <h3>{step.title}</h3>
                            {done && <Check size={19} aria-label="Missão concluída" />}
                          </div>
                          <p><b>Entenda:</b> {step.theory}</p>
                          <p><b>Faça agora:</b> {step.practice}</p>
                          <div className="module-step-actions">
                            <button className="primary" onClick={() => selectLesson(step.lessonId)}>
                              <Play size={16} /> Praticar missão
                            </button>
                            <label className="mission-check">
                              <input
                                type="checkbox"
                                checked={done}
                                onChange={() => toggleModuleStep(selectedModule, index)}
                              />
                              {step.mission}
                            </label>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
                <div className="module-sources">
                  <strong>Referências para continuar</strong>
                  {selectedModule.sources.map((source) => (
                    <a key={source.href} href={source.href} target="_blank" rel="noreferrer" onClick={pauseForRecording}>
                      {source.label} <ExternalLink size={14} />
                    </a>
                  ))}
                </div>
              </section>
            </div>
          </>
        )}

        {view === "tuner" && (
          <>
            <div className="page-heading">
              <div>
                <span className="eyebrow">ANTES DA PRIMEIRA MÚSICA</span>
                <h1>Vamos afinar o ouvido.</h1>
                <p>
                  Toque uma corda solta ou escolha uma abaixo. Lá = {reference}{" "}
                  Hz.
                </p>
              </div>
              <button className="secondary" onClick={() => go("practice")}>
                <ArrowLeft size={17} /> Voltar à música
              </button>
            </div>
            <div className="tuner-layout">
              <section className="tuner-paper">
                <div className="tuner-mode" aria-label="Modo do afinador">
                  <button
                    aria-pressed={autoTuning}
                    onClick={() => setAutoTuning(true)}
                  >
                    Detectar corda
                  </button>
                  <button
                    aria-pressed={!autoTuning}
                    onClick={() => setAutoTuning(false)}
                  >
                    Escolher corda
                  </button>
                </div>
                <div className="string-pickers" aria-label="Escolher corda">
                  {[6, 5, 4, 3, 2, 1].map((s) => (
                    <button
                      className={tuningString === s ? "selected" : ""}
                      key={s}
                      aria-pressed={tuningString === s}
                      onClick={() => {
                        setAutoTuning(false);
                        setTuning(guide.current.select(s));
                        if (!tuner.isListening && !tuner.starting)
                          void tuner.start(device);
                      }}
                    >
                      <small>{s}ª</small>
                      <b>
                        {pitchLabel(activeTuning.strings[s - 1]).slice(0, -1)}
                      </b>
                      {checked.includes(s) ? <Check size={14} /> : <span />}
                    </button>
                  ))}
                </div>
                <div className={`tuner-note ${centered ? "tuned" : ""}`}>
                  <span>{stringName(activeTuning, tuningString)}</span>
                  <strong>
                    {pitchLabel(activeTuning.strings[tuningString - 1])}
                  </strong>
                  <span>{tuningFrequency.toFixed(2)} Hz · alvo</span>
                </div>
                <div className="tuning-meter">
                  <div className="tuning-center" />
                  <span
                    className="meter-needle"
                    style={{
                      left: `${!fresh || cents === null ? 50 : 50 + Math.max(-50, Math.min(50, cents)) * 0.9}%`,
                      opacity: fresh ? 1 : 0,
                    }}
                  />
                  <div className="meter-ticks">
                    {Array.from({ length: 21 }, (_, i) => (
                      <i key={i} />
                    ))}
                  </div>
                </div>
                <div className="meter-labels">
                  <span>Mais grave</span>
                  <b>no centro</b>
                  <span>Mais agudo</span>
                </div>
                <div className="tuning-status" aria-live="polite">
                  <strong>{tuningMessage}</strong>
                  <p>
                    {tuning.complete
                      ? isStandardTuning
                        ? "Seu violão está pronto para praticar em afinação padrão."
                        : "Seis cordas conferidas na afinação escolhida."
                      : tuning.waitingNext
                        ? "A corda anterior está conferida. Pode deixá-la soar enquanto prepara a próxima."
                        : !fresh
                          ? "A leitura só orienta ajustes enquanto a nota está sendo ouvida."
                          : !nearTarget
                            ? "O som está distante do alvo. Confirme a corda e a oitava antes de girar a tarraxa."
                            : centered
                              ? "Pode parar de girar a tarraxa."
                              : "Faça um ajuste pequeno e toque de novo."}
                  </p>
                  <span>
                    {fresh && cents !== null
                      ? `${cents > 0 ? "+" : ""}${cents.toFixed(1)} cents · ouvido ${tuner.pitch!.frequency.toFixed(2)} Hz`
                      : (tuning.waitingNext || tuning.complete) &&
                          tuner.pitch &&
                          !tuner.pitch.held
                        ? `Som atual: ${tuner.pitch.frequency.toFixed(2)} Hz · medindo`
                        : tuning.waitingNext || tuning.complete
                          ? "Corda conferida · aguardando próximo som"
                          : tuner.pitch?.held
                            ? `Última leitura: ${tuner.pitch.frequency.toFixed(2)} Hz · sinal fraco`
                            : "— cents · aguardando som"}
                  </span>
                </div>
                <div className="practice-actions">
                  <button
                    className="primary"
                    disabled={tuner.starting}
                    onClick={() => {
                      stopDemo();
                      if (tuner.isListening) tuner.stop();
                      else void tuner.start(device);
                    }}
                  >
                    <Mic size={18} />
                    {tuner.isListening
                      ? "Desligar microfone"
                      : "Ativar microfone"}
                  </button>
                  <span>{checked.length}/6 conferidas</span>
                  <button
                    className="icon-button"
                    title="Conferir as seis cordas novamente"
                    aria-label="Conferir as seis cordas novamente"
                    onClick={() => setTuning(guide.current.reset())}
                  >
                    <RotateCcw size={18} />
                  </button>
                </div>
                {tuning.complete && (
                <div className="tuning-complete">
                  <p>
                    {isStandardTuning
                        ? `O mascote escolheu ${tuningRecommendation.title} para você testar agora.`
                        : "Conferência concluída. Para os estudos da biblioteca, use a afinação padrão."}
                  </p>
                  {isStandardTuning && (
                    <button
                      className="secondary"
                      onClick={() => selectLesson(tuningRecommendation.id)}
                    >
                      Testar agora <Play size={17} />
                    </button>
                  )}
                  </div>
                )}
              </section>
              <aside className="tuner-notes">
                <div
                  className={`buddy-coach tuner-buddy ${tuningCelebration ? "celebrate" : ""} ${tuning.complete ? "complete" : ""}`}
                  role="status"
                  aria-live="polite"
                >
                  <img src="./blues-buddy.svg" alt="Mascote violão do Notas no Bolso" />
                  <div className="buddy-bubble">
                    <strong>Bluesinho</strong>
                    <span>
                      {tuning.complete
                        ? `Tudo afinado! ${tuningRecommendation.title} espera por você.`
                        : tuningCelebration
                          ? `Boa! ${stringName(activeTuning, lastCheckedString)} está no ponto.`
                          : tuning.waitingNext
                            ? `Pode deixar soar. Agora é a ${tuningString}ª corda.`
                            : !tuner.isListening
                              ? "Vamos começar? Ative o microfone e toque uma corda."
                              : centered
                                ? "Isso! Segure mais um instante para confirmar."
                                : "Estou ouvindo. Toque uma corda solta de cada vez."}
                    </span>
                  </div>
                </div>
                <h2>Sem pressa na tarraxa.</h2>
                <p>
                  Toque uma corda de cada vez. O verde aparece quando o som
                  permanece próximo do alvo.
                </p>
                <button
                  className="text-button"
                  onClick={() => setHelp("audio")}
                >
                  <CircleHelp size={18} /> Microfone e afinação
                </button>
                <button
                  className="text-button"
                  onClick={() => setAdvanced((v) => !v)}
                  aria-expanded={advanced}
                >
                  <Settings2 size={18} /> Ajustes de referência
                </button>
                {advanced && (
                  <div className="calibration">
                    <label>
                      Lá de referência{" "}
                      <input
                        type="number"
                        min="432"
                        max="445"
                        value={reference}
                        onChange={(e) => {
                          const n = Number(e.target.value);
                          if (n >= 432 && n <= 445) {
                            setReference(n);
                            setTuning(guide.current.reset());
                          }
                        }}
                      />
                      <small>Hz</small>
                    </label>
                    <label>
                      Afinação{" "}
                      <select
                        value={tuningId}
                        onChange={(e) => {
                          setTuningId(e.target.value);
                          setTuning(guide.current.reset());
                        }}
                      >
                        {TUNING_PRESETS.map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {preset.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <p>{activeTuning.hint}</p>
                    {!isStandardTuning && (
                      <p>
                        Os estudos da biblioteca pedem afinação padrão. Volte a
                        Padrão antes de praticar.
                      </p>
                    )}
                    <button
                      className="text-button"
                      onClick={() => {
                        setReference(440);
                        setTuningId("standard");
                        setTuning(guide.current.reset());
                      }}
                    >
                      Restaurar 440 Hz / Padrão
                    </button>
                  </div>
                )}
              </aside>
            </div>
          </>
        )}

        <footer className="audio-footer">
          <span className={`record-dot ${tuner.isListening ? "active" : ""}`} />
          <span>
            {demo
              ? "Ouvindo exemplo · microfone pausado"
              : tuner.isListening
                ? "Microfone ligado"
                : "Microfone desligado"}
          </span>
          <div className="input-meter" aria-label="Nível de entrada">
            <span style={{ width: `${Math.min(100, tuner.rms * 600)}%` }} />
          </div>
          <button
            className="icon-button"
            title="Configurar microfone"
            aria-label="Configurar microfone"
            onClick={() => setHelp("audio")}
          >
            <Settings2 size={16} />
          </button>
          <span className="footer-motto">
            Feito para aprender, não para correr.
          </span>
        </footer>
        {tuner.error && (
          <div role="alert" className="error-banner">
            {tuner.error}
            <button onClick={() => void tuner.start(device)}>
              Tentar novamente
            </button>
          </div>
        )}
      </main>
      {help && (
        <div className="modal-backdrop" onClick={() => setHelp(null)}>
          <HelpDialog
            help={help}
            lesson={lesson}
            device={device}
            devices={tuner.devices}
            setDevice={(id) => {
              pause();
              tuner.stop();
              setDevice(id);
            }}
            close={() => setHelp(null)}
          />
        </div>
      )}
    </div>
  );
}

function HelpDialog({
  help,
  lesson,
  device,
  devices,
  setDevice,
  close,
}: {
  help: "tab" | "lesson" | "audio";
  lesson: BluesLesson;
  device: string;
  devices: MediaDeviceInfo[];
  setDevice: (value: string) => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    return () => previous?.focus();
  }, []);
  return (
    <div
      className="help-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-title"
      tabIndex={-1}
      ref={ref}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
        if (e.key === "Tab") {
          const nodes = ref.current?.querySelectorAll<HTMLElement>(
            "button, select, a[href]",
          );
          if (!nodes?.length) return;
          if (
            e.shiftKey &&
            (document.activeElement === nodes[0] ||
              document.activeElement === ref.current)
          ) {
            e.preventDefault();
            nodes[nodes.length - 1].focus();
          } else if (
            !e.shiftKey &&
            document.activeElement === nodes[nodes.length - 1]
          ) {
            e.preventDefault();
            nodes[0].focus();
          }
        }
      }}
    >
      <button
        className="icon-button modal-close"
        aria-label="Fechar ajuda"
        onClick={close}
      >
        <X />
      </button>
      <CircleHelp size={32} />
      <h2 id="help-title">
        {help === "tab"
          ? "Sua primeira tablatura"
          : help === "lesson"
            ? lesson.title
            : "Vamos ouvir seu violão"}
      </h2>
      {help === "tab" ? (
        <>
          <p>
            As seis linhas são as cordas. A linha de cima é a corda 1, a mais
            fina. A de baixo é a corda 6, a mais grossa.
          </p>
          <p>
            O número na linha é a casa: <b>0 significa corda solta</b>. Toque a
            nota dentro da faixa marcada. Ao acertar, a próxima chega até você.
          </p>
          <p>
            Dedos: 1 indicador, 2 médio, 3 anelar, 4 mínimo. Pressione perto do
            traste, sem encostar nele.
          </p>
          <p>
            O microfone compara notas individuais. Notas iguais em cordas
            diferentes não podem ser distinguidas com certeza. No erro, marcamos
            as posições possíveis.
          </p>
        </>
      ) : help === "lesson" ? (
        <>
          <p>{lesson.tip}</p>
          {lesson.artist && (
            <p>
              {lesson.tuningNote ??
                "Afinação padrão: E A D G B E. Dedilhe uma corda por vez; o exercício avalia notas individuais."}
            </p>
          )}
          {lesson.source ? (
            <>
              <p>
                Arranjo didático próprio, com notas separadas para praticar. Não é
                uma transcrição de gravação comercial.
              </p>
              <a href={lesson.source} target="_blank" rel="noreferrer">
                Abrir referência didática
              </a>
            </>
          ) : (
            <p>
              Transcrição feita a partir do áudio, sem partitura oficial. Confie
              no seu ouvido se alguma nota soar diferente.
            </p>
          )}
        </>
      ) : (
        <>
          <p>
            Prefira um ambiente silencioso. Toque uma corda de cada vez perto do
            microfone. Use fones ao ouvir um exemplo.
          </p>
          <label>
            Entrada de áudio
            <select value={device} onChange={(e) => setDevice(e.target.value)}>
              <option value="">Microfone padrão</option>
              {devices.map((d, i) => (
                <option key={d.deviceId || i} value={d.deviceId}>
                  {d.label || `Microfone ${i + 1}`}
                </option>
              ))}
            </select>
          </label>
          <p>
            As entradas aparecem após conceder permissão. Trocar de entrada
            pausa a captura; ative o microfone novamente.
          </p>
          <p>
            A referência padrão é Lá = 440 Hz. Não use uma casa pressionada para
            ajustar a tarraxa. Se a leitura estiver muito longe do alvo,
            confirme a corda primeiro.
          </p>
        </>
      )}
      <button className="primary" onClick={close}>
        Entendi <Check size={17} />
      </button>
    </div>
  );
}
