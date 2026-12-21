export interface KhmerV3PhraseSegment {
  text: string;
  endPunctuation: string;
}

export interface KhmerV3ProsodyProfile {
  pitchSemitones: number;
  pitchRatio: number;
  tempo: number;
  pauseAfterMs: number;
  warmthGainDb: number;
  volumeGainDb: number;
}

interface EmotionProsodyBase {
  pitchSemitones: number;
  tempo: number;
  warmthGainDb: number;
  volumeGainDb: number;
}

const EMOTION_PROSODY: Record<string, EmotionProsodyBase> = {
  natural: {
    pitchSemitones: 0.35,
    tempo: 0.97,
    warmthGainDb: 1.8,
    volumeGainDb: 0.0,
  },
  happy_laugh: {
    pitchSemitones: 0.85,
    tempo: 1.04,
    warmthGainDb: 1.4,
    volumeGainDb: 0.7,
  },
  comedic_funny: {
    pitchSemitones: 0.72,
    tempo: 1.06,
    warmthGainDb: 1.2,
    volumeGainDb: 0.5,
  },
  empathetic_comfort: {
    pitchSemitones: 0.25,
    tempo: 0.92,
    warmthGainDb: 2.3,
    volumeGainDb: -0.5,
  },
  whisper_secret: {
    pitchSemitones: 0.15,
    tempo: 0.92,
    warmthGainDb: 1.6,
    volumeGainDb: -1.6,
  },
  sad_tearful: {
    pitchSemitones: -0.45,
    tempo: 0.9,
    warmthGainDb: 2.2,
    volumeGainDb: -0.7,
  },
  crying_sobbing: {
    pitchSemitones: -0.55,
    tempo: 0.88,
    warmthGainDb: 2.0,
    volumeGainDb: -0.8,
  },
  angry_intense: {
    pitchSemitones: 0.25,
    tempo: 1.08,
    warmthGainDb: 1.2,
    volumeGainDb: 1.2,
  },
  stern_firm: {
    pitchSemitones: -0.25,
    tempo: 0.96,
    warmthGainDb: 2.0,
    volumeGainDb: 0.5,
  },
  surprised_gasp: {
    pitchSemitones: 0.98,
    tempo: 1.05,
    warmthGainDb: 1.2,
    volumeGainDb: 0.7,
  },
};

const KHMER_QUESTION_PARTICLES = /(?:មែនទេ|ទេ|អី|ឬនៅ|ឯណា|យ៉ាងណា|ហ្នឹង|មែនអី)$/;
const KHMER_SOFT_AFFECTIONATE_PARTICLES = /(?:ណា|ចុះ|ផង|សិន|អើយ|ម្ចាស់|បង|អូន|កូន)$/;
const KHMER_VIVID_EMPHASIS_PARTICLES = /(?:ណាស់|ដាច់ខាត|អស្ចារ្យ|ពិតមែន|ឡើយ|មែនហើយ)$/;
const KHMER_TENDER_TRAILING_PARTICLES = /(?:ទៅហើយ|ម្នាក់ឯង|ប៉ុណ្ណោះ|ទៀតទេ)$/;

function isKhmerCombiningOrDependent(ch: string): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  return (code >= 0x17b6 && code <= 0x17d3) || code === 0x17dd;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function semitonesToRatio(semitones: number): number {
  return Math.pow(2, semitones / 12);
}

function stripTrailingPunctuation(text: string): string {
  return text.replace(/[។៕៖!?…,;\s]+$/g, "").trim();
}

/**
 * Splits Khmer dialogue into natural phrases along punctuation (and space
 * boundaries when long) while preserving ending marks for smooth intonation.
 */
export function splitKhmerPhrasesWithContours(
  rawText: string,
  maxChars = 72
): KhmerV3PhraseSegment[] {
  const preClean = String(rawText || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\[[^\]]+\]/g, " ")
    .replace(/[\u200B-\u200F\uFEFF\u00AD]/g, "")
    .replace(/\.\.\./g, "…")
    .trim();
  if (!preClean) return [];

  const rawPieces = preClean
    .split(/(?<=[។៕៖!?…,;])|[\r\n]+/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const segments: KhmerV3PhraseSegment[] = [];
  for (const piece of rawPieces) {
    const endMatch = piece.match(/([។៕៖!?…,;]+)$/);
    const endPunct = endMatch ? endMatch[1].slice(-1) : "";

    if (piece.length <= maxChars) {
      segments.push({ text: piece, endPunctuation: endPunct });
      continue;
    }

    const words = piece.split(" ").filter(Boolean);
    let current = "";
    for (let wi = 0; wi < words.length; wi++) {
      const word = words[wi];
      if (!current) {
        if (word.length <= maxChars) {
          current = word;
        } else {
          let start = 0;
          while (start < word.length) {
            let end = Math.min(word.length, start + maxChars);
            while (
              end < word.length &&
              (isKhmerCombiningOrDependent(word[end]) ||
                (end > 0 && word[end - 1] === "\u17D2"))
            ) {
              end++;
            }
            const slice = word.slice(start, end).trim();
            if (slice) {
              const isEnd = end >= word.length && wi === words.length - 1;
              segments.push({
                text: slice,
                endPunctuation: isEnd ? endPunct : ",",
              });
            }
            start = end;
          }
        }
      } else if (`${current} ${word}`.length <= maxChars) {
        current = `${current} ${word}`;
      } else {
        segments.push({ text: current, endPunctuation: "," });
        current = word;
      }
    }
    if (current) {
      segments.push({ text: current, endPunctuation: endPunct });
    }
  }
  return segments;
}

/**
 * Computes clean, soft, lively female Khmer intonation (`លើកដាក់សំឡេង ទន់ភ្លន់ ស្អាត`)
 * with zero added breath noise or high-frequency hiss.
 */
export function computeKhmerV3ChunkProsody(params: {
  text?: string;
  emotion?: string;
  preset?: string;
  breathLevel?: string;
  endPunctuation?: string;
  chunkIndex: number;
  totalChunks: number;
  speedRate?: number;
}): KhmerV3ProsodyProfile {
  const emotionKey = String(params.emotion || "natural").trim().toLowerCase();
  const base = EMOTION_PROSODY[emotionKey] || EMOTION_PROSODY.natural;
  const presetKey = String(params.preset || "storyteller").trim().toLowerCase();
  const punct = String(params.endPunctuation || "").trim();
  const cleanPhrase = stripTrailingPunctuation(String(params.text || ""));

  let pitch = base.pitchSemitones;
  let tempo = base.tempo;
  let pauseAfterMs = 170;
  let warmthGainDb = base.warmthGainDb;
  let volumeGainDb = base.volumeGainDb;

  if (presetKey === "storyteller" || presetKey === "warm") {
    warmthGainDb += 0.25;
  } else if (presetKey === "sweet" || presetKey === "gentle" || presetKey === "romance") {
    pitch += 0.24;
    tempo -= 0.02;
    warmthGainDb += 0.35;
  } else if (presetKey === "dramatic" || presetKey === "cinema") {
    tempo -= 0.025;
    warmthGainDb += 0.3;
  }

  // Khmer expressive particle nuances
  if (cleanPhrase) {
    if (KHMER_QUESTION_PARTICLES.test(cleanPhrase) && punct !== "។") {
      pitch += 0.3;
    }
    if (KHMER_SOFT_AFFECTIONATE_PARTICLES.test(cleanPhrase)) {
      pitch += 0.2;
      warmthGainDb += 0.2;
      tempo -= 0.015;
    }
    if (KHMER_VIVID_EMPHASIS_PARTICLES.test(cleanPhrase)) {
      pitch += 0.22;
      tempo += 0.02;
      volumeGainDb += 0.3;
    }
    if (KHMER_TENDER_TRAILING_PARTICLES.test(cleanPhrase)) {
      pitch -= 0.16;
      tempo -= 0.02;
    }
  }

  // Phrase-ending melodic contour (លើកដាក់សំឡេង)
  if (punct === "?") {
    pitch += 0.6;
    tempo += 0.015;
    pauseAfterMs = 250;
  } else if (punct === "!") {
    pitch += 0.38;
    tempo += 0.03;
    volumeGainDb += 0.45;
    pauseAfterMs = 210;
  } else if (punct === "…") {
    pitch -= 0.26;
    tempo -= 0.04;
    pauseAfterMs = 290;
  } else if (punct === "," || punct === ";" || punct === "៖") {
    pitch += 0.22;
    pauseAfterMs = 120;
  } else if (punct === "។" || punct === "៕") {
    pitch -= 0.2;
    pauseAfterMs = 225;
  }

  // Gentle conversational arc across multi-clause utterances
  if (params.totalChunks >= 2) {
    const pos = params.chunkIndex / Math.max(1, params.totalChunks - 1);
    if (params.chunkIndex === 0) {
      pitch += 0.18;
    } else if (params.chunkIndex === params.totalChunks - 1 && punct !== "?") {
      pitch -= 0.2;
      tempo -= 0.015;
    } else {
      pitch += Math.sin(pos * Math.PI) * 0.18 + (params.chunkIndex % 2 === 1 ? 0.12 : -0.06);
    }
  }

  const speedMult = clamp(Number(params.speedRate) || 1.0, 0.78, 1.32);
  const clampedPitch = clamp(pitch, -1.25, 1.65);
  const clampedTempo = clamp(tempo * speedMult, 0.85, 1.18);

  return {
    pitchSemitones: Number(clampedPitch.toFixed(3)),
    pitchRatio: Number(semitonesToRatio(clampedPitch).toFixed(4)),
    tempo: Number(clampedTempo.toFixed(3)),
    pauseAfterMs: Math.round(clamp(pauseAfterMs, 75, 340)),
    warmthGainDb: Number(clamp(warmthGainDb, 0, 2.8).toFixed(2)),
    volumeGainDb: Number(clamp(volumeGainDb, -3.0, 2.0).toFixed(2)),
  };
}

/**
 * Builds the FFmpeg per-chunk formant-preserving pitch & tempo filter with smooth
 * transients for clean, natural female voice articulation.
 */
export function buildKhmerV3ChunkProsodyFilter(
  profile: KhmerV3ProsodyProfile
): string {
  return `rubberband=tempo=${profile.tempo.toFixed(3)}:pitch=${profile.pitchRatio.toFixed(4)}:formant=preserved:transients=smooth`;
}

/**
 * Builds a clean, warm, zero-hiss studio mastering chain for Khmer TTS v3:
 * gentle low-mid warmth, softened harshness, smooth compression, zero added
 * breath noise, zero treble hiss, and zero echo.
 */
export function buildKhmerV3MasteringFilterChain(
  profile: KhmerV3ProsodyProfile
): string {
  const filters = [
    "highpass=f=70",
    "lowpass=f=10800",
    `equalizer=f=230:width_type=q:w=1.2:g=${profile.warmthGainDb.toFixed(2)}`,
    "equalizer=f=3100:width_type=q:w=2.0:g=-1.50",
    "acompressor=threshold=-22dB:ratio=1.9:attack=20:release=160:makeup=1.2",
  ];
  if (Math.abs(profile.volumeGainDb) >= 0.1) {
    filters.push(`volume=${profile.volumeGainDb.toFixed(2)}dB`);
  }
  filters.push("alimiter=limit=0.92:attack=5:release=50:level=disabled");
  return filters.join(",");
}
