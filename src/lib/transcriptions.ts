import type { BluesLesson, TabNote } from "./blues";

// Transcribed by ear-and-spectrum from recordings the user supplied; no score exists.
// Both recordings sound a semitone below these tabs (guitars tuned down a half step),
// so everything is written one semitone up to be played in standard tuning.
//
// Each bar is [chord, notes]; a note is "string.fret.finger" lasting one sixteenth,
// or "string.fret.finger:n" lasting n sixteenths ("4/3" is an eighth-note triplet).
export type Phrase = { title: string; bars: [chord: string, notes: string][] };

const sixteenths = (value = "1") => {
  const [top, bottom = 1] = value.split("/").map(Number);
  return top / bottom;
};

function transcription(
  meta: Omit<BluesLesson, "notes" | "sections" | "subtitle" | "kind">,
  phrases: Phrase[],
): BluesLesson {
  const notes: TabNote[] = [];
  let bar = 0;
  const sections = phrases.map((phrase) => {
    const start = notes.length;
    for (const [chord, line] of phrase.bars) {
      bar++;
      for (const token of line.split(" ")) {
        const [position, length] = token.split(":");
        const [string, fret, finger] = position.split(".").map(Number);
        notes.push({ string, fret, finger, chord, bar, beats: sixteenths(length) / 4 });
      }
    }
    return { title: phrase.title, start, end: notes.length - 1 };
  });
  return {
    ...meta,
    // "Dedilhado" makes the follower check every single note, even the long ones.
    kind: "Dedilhado",
    subtitle: `${meta.artist} · ${meta.arrangement}`,
    notes,
    sections,
  };
}

const fases5: Phrase[] = [
  {
    title: "Tema A · com a corda Mi solta",
    bars: [
      ["Am", "4.7.1 1.0.0 1.13.4 1.0.0 1.12.3 1.0.0 1.8.4 1.0.0 1.5.1 1.0.0 1.7.3 1.0.0 1.15.4 1.0.0 1.12.1 1.0.0"],
      ["Am", "1.7.1 1.0.0 1.8.2 1.0.0 1.10.4 1.0.0 1.8.2 1.0.0 1.5.1 1.0.0 1.7.3 1.0.0 1.10.4 1.0.0 1.8.2 1.0.0"],
      ["Am", "4.7.1 1.0.0 1.13.4 1.0.0 1.12.3 1.0.0 1.8.4 1.0.0 1.5.1 1.0.0 1.7.3 1.0.0 1.19.4 1.0.0 1.17.2 1.0.0"],
      ["Am", "1.12.1 1.0.0 1.8.1 1.0.0 1.10.3 1.0.0 1.8.1 1.0.0 1.5.1 1.0.0 1.7.3 1.0.0 1.10.4 1.0.0 1.8.2 1.0.0"],
    ],
  },
  {
    title: "Tema B · dedilhado grave",
    bars: [
      ["F", "5.3.3 4.3.3 2.3.3 4.3.3 2.1.1 4.3.3 4.2.2 5.3.3 2.3.3 2.1.1 3.0.0 4.3.3 1.0.0 2.1.1 2.3.3 4.3.3"],
      ["F", "5.3.3 4.3.3 2.3.3 4.3.3 2.1.1 4.3.3 4.2.2 5.3.3 2.3.3 2.1.1 3.0.0 4.3.3 2.0.0 2.1.1 4.3.3 3.0.0"],
      ["Dm", "5.3.3 4.3.3 2.3.3 4.3.3 2.1.1 4.3.3 4.2.2 5.3.3 1.3.3 2.1.1 3.0.0 4.3.3 1.1.1 2.1.1 2.3.3 2.1.1"],
      ["Dm", "5.3.3 4.3.3 3.2.2 2.0.0 1.1.1 2.0.0 3.2.2 4.3.3 1.0.0 1.7.4 1.0.0 3.5.2 1.5.2 3.5.2 2.6.3 2.5.2"],
    ],
  },
  {
    title: "Tema A · volta",
    bars: [
      ["F", "4.7.4 1.0.0 1.13.4 1.0.0 1.12.3 1.0.0 1.8.4 1.0.0 1.5.1 1.0.0 1.7.3 1.0.0 1.15.4 1.0.0 1.12.1 1.0.0"],
      ["F", "1.7.1 1.0.0 1.8.2 1.0.0 1.10.4 1.0.0 1.8.2 1.0.0 1.5.1 1.0.0 1.7.3 1.0.0 1.10.4 1.0.0 1.8.2 1.0.0"],
      ["F", "4.7.1 1.0.0 1.13.4 1.0.0 1.12.3 1.0.0 1.8.4 1.0.0 1.5.1 1.0.0 1.7.3 1.0.0 1.15.4 1.0.0 1.12.1 1.0.0"],
      ["F", "1.7.1 1.0.0 1.8.2 1.0.0 1.10.4 1.0.0 1.8.2 1.0.0 1.5.1 1.0.0 1.7.3 1.0.0 1.10.4 1.0.0 1.8.2 1.0.0"],
    ],
  },
  {
    title: "Final · arpejo e descida em tercinas",
    bars: [
      ["F", "5.8.2 4.7.1 3.7.1 3.10.4 1.8.2 2.10.4 3.9.3 4.10.4 1.10.4 1.8.2 3.12.4 3.10.2 1.12.4 1.8.2 3.10.4 2.8.2"],
      ["F", "5.8.2 4.7.1 3.7.1 3.10.4 1.8.2 2.10.4 3.9.3 4.10.4 1.10.4 1.8.2 2.8.2 3.10.4 1.7.1 1.8.2 3.10.4 3.9.3"],
      ["C", "6.8.2 5.7.1 4.10.4 4.9.3 5.10.4 5.8.2 5.7.1 6.8.2 2.8.2:2 1.0.0:2 1.10.4:2 1.8.2:2"],
      ["C", "1.7.1:4/3 1.8.2:2/3 1.7.1:2/3 2.10.4:4/3 2.8.2:4/3 2.10.4:4/3 2.8.2:4/3 3.10.4:4/3 3.7.1:4/3 3.9.3:4/3 4.10.4:4/3 4.7.1:4/3 4.9.3:4/3"],
      ["F", "5.8.2:16"],
    ],
  },
];

const crushingDeepSolo: Phrase[] = [
  {
    title: "Tema · pergunta",
    bars: [
      ["Em", "1.5.2:6 1.4.1:10"],
      ["Em", "1.5.2:4 1.7.4:2 1.0.0:10"],
      ["Em", "1.0.0:16"],
      ["F", "2.0.0:6 3.5.2:10"],
    ],
  },
  {
    title: "Tema · resposta",
    bars: [
      ["C", "2.8.4 1.5.1:5 2.8.4:10"],
      ["C", "3.7.3:2 3.5.1 3.7.3:3 1.5.1:2 1.7.3:8"],
      ["C", "2.8.4:14 2.3.1 3.5.3"],
      ["D", "2.3.1:8 2.5.3 2.6.4 2.5.3 2.6.4 2.5.3 2.4.2 2.3.1 1.0.0"],
    ],
  },
  {
    title: "Tema · volta mais alta",
    bars: [
      ["Em", "1.5.3:6 1.4.2:10"],
      ["Em", "2.10.1:3 2.12.3:3 1.10.1 1.12.3:9"],
      ["Em", "1.12.3:16"],
      ["F", "2.10.1:2 2.12.3:4 2.13.4:10"],
    ],
  },
  {
    title: "Tema · corrida final",
    bars: [
      ["C", "2.8.1 2.10.3:5 2.8.1:10"],
      ["C", "2.10.3:6 1.8.1 1.10.3:9"],
      ["C", "1.8.1:16"],
      ["C", "1.19.3 1.15.4 1.12.1 2.12.1 1.12.1 1.8.2 1.7.1 2.8.2 1.8.2 1.7.1 2.8.2 3.9.3 3.9.3 3.7.1 4.9.3 3.0.0"],
    ],
  },
  {
    title: "Solo · respiro e subida",
    bars: [
      ["Am", "3.7.1 3.9.3:13 2.8.2 2.7.1"],
      ["Am", "3.8.2:16"],
      ["D", "4.9.3:14 4.7.1 5.10.4"],
      ["D", "4.7.1:6 4.9.3:8 3.7.1:2"],
    ],
  },
  {
    title: "Solo · canto agudo",
    bars: [
      ["Em", "3.9.3:6 2.7.1:3 2.8.2:2 1.7.1:3 1.12.3:2"],
      ["G", "1.10.1:6 1.17.4:2 1.15.2:6 2.17.4 2.15.2"],
      ["C", "1.15.2:6 1.17.4:2 1.15.2:6 1.12.3 1.10.1"],
      ["C", "1.12.3:16"],
    ],
  },
  {
    title: "Solo · cascatas rápidas",
    bars: [
      ["Am", "1.3.2 1.0.0 3.5.4 3.2.1 3.0.0 3.5.4 1.3.2 1.0.0 3.5.4 3.2.1 3.0.0 3.5.4 1.3.2 1.0.0 3.5.4 3.0.0"],
      ["Am", "1.5.4 1.0.0 3.0.0:2 3.5.4 2.3.2 1.0.0 1.3.2 1.5.4 2.12.3 2.13.4 2.12.3 1.10.1 1.12.3 1.14.1 1.15.2"],
      ["D", "1.17.4 1.15.2 1.14.1 1.10.4 1.8.2 1.7.1 2.10.4 2.7.1:3 3.7.1:2 4.7.1 2.10.4 1.7.1 1.5.4"],
      ["D", "1.2.1 2.3.2:2 1.2.1 2.3.2 3.2.1 3.0.0 3.2.1 1.2.1 2.3.2 3.2.1 4.4.3 3.2.1 2.0.0:2 2.3.2"],
    ],
  },
  {
    title: "Solo · preparação",
    bars: [
      ["Em", "1.0.0 1.2.1:5 1.3.2:10"],
      ["G", "1.3.2 1.5.4:5 1.7.1:10"],
      ["C", "1.10.4:3 1.8.2 1.7.1 2.8.2 2.7.1:2 3.9.3:2 3.7.1:3 4.10.4 4.9.3:2"],
      ["C", "6.7.1:3 6.10.4 5.7.1 5.10.4 4.7.1:2 4.9.3:2 3.9.3:2 2.8.2:2 2.10.4:2"],
    ],
  },
  {
    title: "Clímax · primeira onda",
    bars: [
      ["C", "2.10.4:3 1.7.1:11 1.8.4:2"],
      ["D", "1.5.1:14 1.3.2 1.0.0"],
      ["B", "1.2.1:2 1.3.2 1.2.1:3 1.3.2 1.2.1 4.4.3:2 1.2.1:2 1.5.4 1.2.1 3.2.1 4.4.3"],
      ["B", "4.0.0:2 4.4.3 3.0.0 3.2.1 3.4.3 3.5.4 2.3.2 1.0.0 1.2.1 1.3.2 1.5.4 1.7.1 1.8.2 1.10.4:2"],
    ],
  },
  {
    title: "Clímax · segunda onda",
    bars: [
      ["Em", "1.10.2 1.12.4:14 1.7.1"],
      ["G", "1.10.4:6 1.8.2 2.10.4 1.7.1:8"],
      ["C", "1.7.1:3 1.8.2:2 2.10.4:2 1.7.1:2 2.7.1:2 2.8.2:2 2.7.1 3.9.3 2.0.0"],
      ["C", "3.7.1 3.9.3:2 4.9.3 4.7.1 5.10.4 5.7.1:3 5.10.4 4.7.1 4.9.3 3.7.1 3.9.3 2.8.2 1.7.1"],
    ],
  },
  {
    title: "Clímax · nota final",
    bars: [
      ["Am", "1.7.1:13 2.8.2:2 2.10.4"],
      ["D", "1.10.4:14 3.12.3 2.12.3"],
      ["Em", "1.10.1 1.12.3:12 1.11.2 1.10.1:2"],
      ["Em", "1.12.3:16"],
    ],
  },
  {
    title: "Despedida · tema calmo",
    bars: [
      ["Em", "1.5.2:7 1.4.1:9"],
      ["Em", "1.5.2:4 1.7.4:2 1.0.0:10"],
      ["Em", "1.5.3:6 1.3.1:10"],
      ["F", "2.0.0:6 3.5.3:10"],
    ],
  },
  {
    title: "Despedida · resposta",
    bars: [
      ["C", "1.3.1:3 1.5.3:3 1.3.1:10"],
      ["C", "3.7.3:2 3.5.1 3.7.3:3 1.5.1:3 1.7.3:7"],
      ["C", "2.8.4:14 2.5.1:2"],
      ["C", "3.7.3 3.5.1 3.7.3:5 2.5.1:9"],
    ],
  },
  {
    title: "Despedida · últimas notas",
    bars: [
      ["Em", "2.5.1:2 2.8.4:4 1.7.3:10"],
      ["Em", "1.17.4:6 1.15.2:7 4.15.4 4.14.3 4.12.1"],
      ["Em", "5.15.4:3 5.14.3:9 4.12.1 3.12.1 2.12.1 1.12.1"],
      ["Em", "1.12.1:16"],
    ],
  },
];

const crushingDeepBase: Phrase[] = [
  {
    title: "Abertura · frase 1",
    bars: [
      ["Em", "1.0.0:6 1.2.1:10"],
      ["Em", "1.3.2:8 1.5.4:8"],
      ["Em", "1.0.0:8 1.2.1:8"],
      ["Em", "1.3.2:8 1.5.4:8"],
    ],
  },
  {
    title: "Abertura · frase 2",
    bars: [
      ["C", "1.0.0:16"],
      ["C", "1.2.1:16"],
      ["C", "1.5.4:4 1.3.2:12"],
      ["C", "1.2.1:8 2.3.2:8"],
    ],
  },
  {
    title: "Abertura · frase 3",
    bars: [
      ["Em", "1.0.0:6 1.7.1:3 2.7.1:7"],
      ["Em", "2.8.2:8 2.10.4:8"],
      ["Am", "2.8.2:6 1.12.4:10"],
      ["G", "1.10.2:8 1.3.1:8"],
    ],
  },
  {
    title: "Abertura · frase 4",
    bars: [
      ["C", "1.0.0:6 1.5.3:3 1.0.0:7"],
      ["C", "1.0.0:8 1.5.1:8"],
      ["Em", "1.5.1:2 1.7.3:4 2.8.4:3 1.7.3:7"],
      ["Em", "1.7.3:16"],
    ],
  },
  {
    title: "Base do tema · primeira volta",
    bars: [
      ["Em", "6.0.0:4 5.2.2:4 4.2.2:4 5.2.2:4"],
      ["Em", "6.0.0:4 5.2.2:4 4.2.2:4 5.2.2:4"],
      ["Em", "6.0.0:4 5.2.2:4 4.2.2:4 5.2.2:4"],
      ["F", "6.1.1:4 5.3.3:4 4.3.3:4 5.3.3:4"],
      ["C", "5.3.3:4 3.0.0:4 2.1.1:4 3.0.0:4"],
      ["C", "5.3.3:4 3.0.0:4 2.1.1:4 3.0.0:4"],
      ["C", "5.3.3:4 3.0.0:4 2.1.1:4 3.0.0:4"],
      ["D", "4.0.0:4 3.2.2:4 2.3.3:4 3.2.2:4"],
    ],
  },
  {
    title: "Base do tema · segunda volta",
    bars: [
      ["Em", "6.0.0:4 5.2.2:4 4.2.2:4 5.2.2:4"],
      ["Em", "6.0.0:4 5.2.2:4 4.2.2:4 5.2.2:4"],
      ["Em", "6.0.0:4 5.2.2:4 4.2.2:4 5.2.2:4"],
      ["F", "6.1.1:4 5.3.3:4 4.3.3:4 5.3.3:4"],
      ["C", "5.3.3:4 3.0.0:4 2.1.1:4 3.0.0:4"],
      ["C", "5.3.3:4 3.0.0:4 2.1.1:4 3.0.0:4"],
      ["C", "5.3.3:4 3.0.0:4 2.1.1:4 3.0.0:4"],
      ["C", "5.3.3:4 3.0.0:4 2.1.1:4 3.0.0:4"],
    ],
  },
  {
    title: "Arpejo do meio · primeira volta",
    bars: [
      ["Em", "2.8.2 1.0.0 1.7.1 2.8.2 2.8.2 1.0.0 1.7.1 2.8.2 2.8.2 1.0.0 1.7.1 2.8.2 2.8.2 1.0.0 1.7.1 2.8.2"],
      ["Em", "2.8.2 1.0.0 1.7.1 2.8.2 2.8.2 1.0.0 1.7.1 2.8.2 2.8.2 1.0.0 1.10.4 1.7.1 2.7.1 1.0.0 1.7.1 2.8.2"],
      ["Em", "2.8.2 1.0.0 1.7.1 2.8.2 2.8.2 1.0.0 1.7.1 2.8.2 2.8.2 1.0.0 1.7.1 2.8.2 2.8.2 1.0.0 1.7.1 2.7.1"],
      ["Em", "2.8.2 1.0.0 1.7.1 2.8.2 2.8.2 1.0.0 1.7.1 2.8.2 2.8.2 3.9.3 2.10.4 2.8.2 2.10.4 3.9.3 2.10.4 2.7.1"],
    ],
  },
  {
    title: "Arpejo do meio · segunda volta",
    bars: [
      ["Em", "2.8.2 1.0.0 1.7.1 2.8.2 2.8.2 1.0.0 1.7.1 2.8.2 2.8.2 1.0.0 1.7.1 2.8.2 2.8.2 1.0.0 1.7.1 2.8.2"],
      ["Em", "2.8.2 1.0.0 1.7.1 2.8.2 2.8.2 1.0.0 1.7.1 2.8.2 2.8.2 1.0.0 1.10.4 1.7.1 2.7.1 1.0.0 1.7.1 2.8.2"],
      ["Em", "2.8.2 1.0.0 1.7.1 2.8.2 2.8.2 1.0.0 1.7.1 2.8.2 2.8.2 1.0.0 1.7.1 2.8.2 2.8.2 1.0.0 1.7.1 2.7.1"],
      ["Em", "2.8.2 1.0.0 1.7.1 2.8.2 2.8.2 1.0.0 1.7.1 2.8.2 2.8.2 3.9.3 2.10.4 2.8.2 2.10.4 3.9.3 2.10.4 2.7.1"],
    ],
  },
];

const halfStep =
  "Afinação padrão: E A D G B E. A gravação soa meio tom abaixo: para tocar junto com ela, abaixe todas as cordas meio tom. Aqui no app, pratique em afinação padrão.";

export const TRANSCRIPTIONS: BluesLesson[] = [
  transcription(
    {
      id: "fases-5-solo",
      title: "Fases 5 · solo",
      artist: "Transcrição do áudio enviado",
      key: "Lá menor",
      arrangement: "Trecho a partir de 58 s, nota por nota",
      bpm: 140,
      meter: "4/4",
      level: "Avançado",
      tuningNote: halfStep,
      tip: "No Tema A a corda Mi solta responde a cada nota da melodia: toque primeiro só as notas pisadas e depois encaixe a corda solta. O Tema B mora nas três primeiras casas e só sobe até a sétima no último compasso. No último compasso as notas viram tercinas. Algumas notas do compasso 8 ficam encobertas pela bateria e são a leitura mais provável.",
    },
    fases5,
  ),
  transcription(
    {
      id: "crushing-deep-solo",
      title: "Below the Crushing Deep · guitarra solo",
      artist: "Transcrição do áudio enviado",
      key: "Mi menor",
      arrangement: "Parte 1 de 2: tema, solo, clímax e despedida",
      bpm: 120,
      meter: "4/4",
      level: "Avançado",
      tuningNote: halfStep,
      tip: "Comece pelo Tema, que é lento e cantado; deixe as cascatas para depois. Slides, bends e vibratos viraram notas fixas. Da última subida da Preparação até o fim do Clímax, tudo está uma oitava abaixo da gravação, para caber no braço do violão. As pausas entre as partes não aparecem.",
    },
    crushingDeepSolo,
  ),
  transcription(
    {
      id: "crushing-deep-base",
      title: "Below the Crushing Deep · cordas de fundo",
      artist: "Transcrição do áudio enviado",
      key: "Mi menor",
      arrangement: "Parte 2 de 2: abertura, base do tema e arpejo",
      bpm: 120,
      meter: "4/4",
      level: "Intermediário",
      tuningNote: halfStep,
      tip: "Esta é a outra guitarra, que toca aberta nos lados da gravação. A Abertura e o Arpejo do meio seguem o áudio. A Base do tema usa os acordes da gravação com um dedilhado simples criado para o estudo, para acompanhar alguém tocando a guitarra solo.",
    },
    crushingDeepBase,
  ),
];
