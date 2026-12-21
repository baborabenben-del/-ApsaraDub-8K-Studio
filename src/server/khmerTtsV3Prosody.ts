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
  airGainDb: number;
  volumeGainDb: number;
  reverbWet: number;
}

interface EmotionProsodyBase {
  pitchSemitones: number;
  tempo: number;
  warmthGainDb: number;
  airGainDb: number;
  volumeGainDb: number;
  reverbWet: number;
}

const EMOTION_PROSODY: Record<string, EmotionProsodyBase> = {
  natural: {
    pitchSemitones: 0.35,
    tempo: 0.97,
    warmthGainDb: 1.9,
    airGainDb: 2.3,
    volumeGainDb: 0.0,
    reverbWet: 0.042,
  },
  happy_laugh: {
    pitchSemitones: 0.8,
    tempo: 1.03,
    warmthGainDb: 1.4,
    airGainDb: 3.0,
    volumeGainDb: 0.7,
    reverbWet: 0.048,
  },
  comedic_funny: {
    pitchSemitones: 0.65,
    tempo: 1.05,
    warmthGainDb: 1.2,
    airGainDb: 2.6,
    volumeGainDb: 0.5,
    reverbWet: 0.04,
  },
  empathetic_comfort: {
    pitchSemitones: 0.25,
    tempo: 0.92,
    warmthGainDb: 2.6,
    airGainDb: 2.6,
    volumeGainDb: -0.7,
    reverbWet: 0.055,
  },
  whisper_secret: {
    pitchSemitones: 0.15,
    tempo: 0.91,
    warmthGainDb: 1.1,
    airGainDb: 3.4,
    volumeGainDb: -2.4,
    reverbWet: 0.058,
  },
  sad_tearful: {
    pitchSemitones: -0.45,
    tempo: 0.9,
    warmthGainDb: 2.4,
    airGainDb: 1.2,
    volumeGainDb: -0.9,
    reverbWet: 0.056,
  },
  crying_sobbing: {
    pitchSemitones: -0.55,
    tempo: 0.88,
    warmthGainDb: 2.2,
    airGainDb: 1.0,
    volumeGainDb: -1.1,
    reverbWet: 0.06,
  },
  angry_intense: {
    pitchSemitones: 0.2,
    tempo: 1.07,
    warmthGainDb: 1.0,
    airGainDb: 1.6,
    volumeGainDb: 1.3,
    reverbWet: 0.032,
  },
  stern_firm: {
    pitchSemitones: -0.25,
    tempo: 0.96,
    warmthGainDb: 2.1,
    airGainDb: 1.2,
    volumeGainDb: 0.5,
    reverbWet: 0.036,
  },
  surprised_gasp: {
    pitchSemitones: 0.95,
    tempo: 1.04,
    warmthGainDb: 1.0,
    airGainDb: 2.9,
    volumeGainDb: 0.7,
    reverbWet: 0.045,
  },
};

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

/**
 * Splits Khmer dialogue into natural breath phrases along punctuation while
 * preserving ending punctuation so each clause gets realistic rise-and-fall
 * intonation and breath pause duration.
 */
export function splitKhmerPhrasesWithContours(
  rawText: string,
  maxChars = 115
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
 * Computes subtle, natural female Khmer intonation (`លើកដាក់សំឡេង`), pacing,
 * warmth, and pause timing for a phrase without distorting formant quality.
 */
export function computeKhmerV3ChunkProsody(params: {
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
  const breathKey = String(params.breathLevel || "natural").trim().toLowerCase();
  const punct = String(params.endPunctuation || "").trim();

  let pitch = base.pitchSemitones;
  let tempo = base.tempo;
  let pauseAfterMs = 170;
  let airGainDb = base.airGainDb;
  let warmthGainDb = base.warmthGainDb;
  let volumeGainDb = base.volumeGainDb;
  let reverbWet = base.reverbWet;

  // Sweet storytelling / romance preset nuance
  if (presetKey === "storyteller" || presetKey === "warm") {
    warmthGainDb += 0.35;
    airGainDb += 0.25;
  } else if (presetKey === "sweet" || presetKey === "gentle" || presetKey === "romance") {
    pitch += 0.22;
    tempo -= 0.02;
    warmthGainDb += 0.45;
    airGainDb += 0.4;
    reverbWet += 0.008;
  } else if (presetKey === "dramatic" || presetKey === "cinema") {
    tempo -= 0.03;
    warmthGainDb += 0.4;
    reverbWet += 0.01;
  }

  // Breath air nuance
  if (breathKey === "breathy" || breathKey === "soft" || breathKey === "heavy") {
    airGainDb += 0.65;
    reverbWet += 0.008;
  } else if (breathKey === "clean" || breathKey === "crisp") {
    airGainDb -= 0.3;
    reverbWet -= 0.01;
  }

  // Phrase-ending melodic contour (លើកដាក់សំឡេង)
  if (punct === "?") {
    pitch += 0.48;
    pauseAfterMs = 260;
  } else if (punct === "!") {
    pitch += 0.26;
    tempo += 0.02;
    volumeGainDb += 0.45;
    pauseAfterMs = 215;
  } else if (punct === "…") {
    pitch -= 0.22;
    tempo -= 0.04;
    pauseAfterMs = 310;
  } else if (punct === "," || punct === ";" || punct === "៖") {
    pitch += 0.18;
    pauseAfterMs = 115;
  } else if (punct === "។" || punct === "៕") {
    pitch -= 0.18;
    pauseAfterMs = 225;
  }

  // Gentle conversational arc across multi-clause utterances
  if (params.totalChunks >= 2) {
    if (params.chunkIndex === 0) {
      pitch += 0.14;
    } else if (params.chunkIndex === params.totalChunks - 1 && punct !== "?") {
      pitch -= 0.16;
    } else if (params.chunkIndex % 2 === 1) {
      pitch += 0.08;
    }
  }

  const speedMult = clamp(Number(params.speedRate) || 1.0, 0.78, 1.32);
  const clampedPitch = clamp(pitch, -1.2, 1.5);
  const clampedTempo = clamp(tempo * speedMult, 0.84, 1.18);

  return {
    pitchSemitones: Number(clampedPitch.toFixed(3)),
    pitchRatio: Number(semitonesToRatio(clampedPitch).toFixed(4)),
    tempo: Number(clampedTempo.toFixed(3)),
    pauseAfterMs: Math.round(clamp(pauseAfterMs, 70, 360)),
    warmthGainDb: Number(clamp(warmthGainDb, 0, 3.6).toFixed(2)),
    airGainDb: Number(clamp(airGainDb, 0, 4.2).toFixed(2)),
    volumeGainDb: Number(clamp(volumeGainDb, -4.0, 2.5).toFixed(2)),
    reverbWet: Number(clamp(reverbWet, 0.015, 0.075).toFixed(3)),
  };
}

/**
 * Builds the FFmpeg per-chunk formant-preserving pitch & tempo filter.
 */
export function buildKhmerV3ChunkProsodyFilter(
  profile: KhmerV3ProsodyProfile
): string {
  return `rubberband=tempo=${profile.tempo.toFixed(3)}:pitch=${profile.pitchRatio.toFixed(4)}:formant=preserved`;
}

/**
 * Builds the silky, warm studio mastering chain tailored for female Khmer VITS voices:
 * gentle chest warmth, reduced metallic upper-mid resonance, airy sweetness, smooth
 * dynamics, barely-there intimate studio room air, and protective peak limiting.
 */
export function buildKhmerV3MasteringFilterChain(
  profile: KhmerV3ProsodyProfile
): string {
  const wet2 = Math.max(0.01, Number((profile.reverbWet * 0.55).toFixed(3)));
  const filters = [
    "highpass=f=70",
    "lowpass=f=11200",
    `equalizer=f=240:width_type=q:w=1.2:g=${profile.warmthGainDb.toFixed(2)}`,
    "equalizer=f=3200:width_type=q:w=2.0:g=-1.80",
    "equalizer=f=5400:width_type=q:w=1.6:g=1.40",
    `treble=g=${profile.airGainDb.toFixed(2)}:f=8000`,
    "acompressor=threshold=-21dB:ratio=2.1:attack=16:release=145:makeup=1.5",
    `aecho=0.88:0.86:19|31:${profile.reverbWet.toFixed(3)}|${wet2.toFixed(3)}`,
  ];
  if (Math.abs(profile.volumeGainDb) >= 0.1) {
    filters.push(`volume=${profile.volumeGainDb.toFixed(2)}dB`);
  }
  filters.push("alimiter=limit=0.92:attack=4:release=40");
  return filters.join(",");
}
