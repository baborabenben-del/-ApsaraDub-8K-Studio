import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import * as ort from "onnxruntime-node";
import {
  buildKhmerV3ChunkProsodyFilter,
  buildKhmerV3MasteringFilterChain,
  computeKhmerV3ChunkProsody,
  splitKhmerPhrasesWithContours,
  type KhmerV3ProsodyProfile,
} from "./khmerTtsV3Prosody.ts";

const execFileAsync = promisify(execFile);

export const KHMER_TTS_V3_REPO = "sengtha/khmer-tts-female-v2";
export const KHMER_TTS_V3_FILENAME = "khmer_tts_v3.onnx";
export const KHMER_TTS_V3_META_FILENAME = "tts_meta.json";
export const KHMER_TTS_V3_LICENSE = "CC-BY-SA-4.0";
export const KHMER_TTS_V3_ATTRIBUTION = "DDD-Cambodia / sengtha/khmer-tts-female-v2";
export const KHMER_TTS_V3_SAMPLE_RATE = 22050;
export const KHMER_TTS_V3_OUTPUT_SAMPLE_RATE = 48000;

const MODEL_DOWNLOAD_URL = `https://huggingface.co/${KHMER_TTS_V3_REPO}/resolve/main/${KHMER_TTS_V3_FILENAME}`;
const META_DOWNLOAD_URL = `https://huggingface.co/${KHMER_TTS_V3_REPO}/resolve/main/${KHMER_TTS_V3_META_FILENAME}`;

export interface KhmerTtsV3Meta {
  vocab: string[];
  add_blank?: boolean;
  sample_rate?: number;
  pad?: string;
  bos?: string;
  eos?: string;
  blank?: string;
  input_names?: string[];
}

export interface KhmerTtsV3Status {
  status: "idle" | "loading" | "ready" | "error";
  ready: boolean;
  repoId: string;
  modelFile: string;
  license: string;
  attribution: string;
  sampleRate: number;
  cachedOnDisk: boolean;
  lastLoadMs?: number;
  error?: string;
}

/**
 * Strips vocal markup tags and invisible Unicode marks while preserving Khmer script,
 * digits, punctuation, and Latin characters supported by `khmer_tts_v3.onnx`.
 */
export function cleanTextForKhmerTtsV3(rawText: string): string {
  return String(rawText || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\[[^\]]+\]/g, " ")
    .replace(/[\u200B-\u200F\uFEFF\u00AD]/g, "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isKhmerCombiningOrDependent(ch: string): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  return (code >= 0x17b6 && code <= 0x17d3) || code === 0x17dd;
}

/**
 * Splits Khmer dialogue/narration into natural sentence chunks without breaking
 * subscript clusters (`្` + consonant) or dependent vowels.
 */
export function splitKhmerForV3(rawText: string, maxChars = 170): string[] {
  const preClean = String(rawText || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\[[^\]]+\]/g, " ")
    .replace(/[\u200B-\u200F\uFEFF\u00AD]/g, "")
    .trim();
  if (!preClean) return [];

  const sentencePieces = preClean
    .split(/(?<=[។៕៖!?;…])|[\r\n]+/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const piece of sentencePieces) {
    if (piece.length <= maxChars) {
      chunks.push(piece);
      continue;
    }
    const words = piece.split(" ").filter(Boolean);
    let current = "";
    for (const word of words) {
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
            if (slice) chunks.push(slice);
            start = end;
          }
        }
      } else if (`${current} ${word}`.length <= maxChars) {
        current = `${current} ${word}`;
      } else {
        chunks.push(current);
        current = word;
      }
    }
    if (current) chunks.push(current);
  }
  return chunks;
}

/**
 * Maps cleaned text characters to `khmer_tts_v3.onnx` grapheme IDs,
 * interleaving the blank token (`@`) when `meta.add_blank` is enabled.
 */
export function tokenizeForKhmerTtsV3(
  text: string,
  meta: KhmerTtsV3Meta
): number[] {
  const clean = cleanTextForKhmerTtsV3(text);
  if (!clean) return [];

  const idOf = new Map<string, number>();
  meta.vocab.forEach((ch, idx) => {
    idOf.set(ch, idx);
  });
  const addBlank = meta.add_blank !== false;
  const blankId = idOf.get(meta.blank ?? "@") ?? 0;

  const ids: number[] = [];
  if (addBlank) ids.push(blankId);

  let hasRealToken = false;
  for (const ch of clean) {
    const id = idOf.get(ch);
    if (id !== undefined) {
      ids.push(id);
      if (addBlank) ids.push(blankId);
      if (ch.trim().length > 0) hasRealToken = true;
    }
  }
  return hasRealToken ? ids : [];
}

/**
 * Joins mono Float32 waveform chunks with smooth cosine edge fades and clean pauses.
 */
export function concatFloat32V3WithPause(
  chunks: Float32Array[],
  sampleRate = KHMER_TTS_V3_SAMPLE_RATE,
  pauseMs = 160
): Float32Array {
  if (chunks.length === 0) return new Float32Array(0);
  if (chunks.length === 1) return chunks[0];

  const fadeSamples = Math.min(Math.round(sampleRate * 0.008), 256);
  const pauseSamples = Math.max(0, Math.round((sampleRate * pauseMs) / 1000));
  const totalLen =
    chunks.reduce((sum, c) => sum + c.length, 0) +
    pauseSamples * Math.max(0, chunks.length - 1);

  const out = new Float32Array(totalLen);
  let cursor = 0;
  for (let idx = 0; idx < chunks.length; idx++) {
    const src = chunks[idx];
    out.set(src, cursor);
    const localFade = Math.min(fadeSamples, Math.floor(src.length / 4));
    for (let i = 0; i < localFade; i++) {
      const gain = 0.5 - 0.5 * Math.cos((Math.PI * i) / localFade);
      out[cursor + i] *= gain;
      out[cursor + src.length - 1 - i] *= gain;
    }
    cursor += src.length;
    if (idx < chunks.length - 1) {
      cursor += pauseSamples;
    }
  }
  return out;
}

/**
 * Encodes mono Float32 samples into a standard 16-bit PCM RIFF/WAV Buffer.
 */
export function encodeFloat32V3ToMono16Wav(
  samples: Float32Array,
  sampleRate = KHMER_TTS_V3_SAMPLE_RATE
): Buffer {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buf = Buffer.allocUnsafe(44 + dataSize);

  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i] || 0));
    const v = s < 0 ? Math.round(s * 32768) : Math.round(s * 32767);
    buf.writeInt16LE(Math.max(-32768, Math.min(32767, v)), 44 + i * 2);
  }
  return buf;
}

function getCandidateModelDirs(): string[] {
  const sub = KHMER_TTS_V3_REPO.split("/");
  return Array.from(
    new Set([
      path.join(process.cwd(), "node_modules", "@huggingface", "transformers", ".cache", ...sub),
      path.join(os.tmpdir(), "apsaradub-hf-cache", ...sub),
    ])
  );
}

function findCachedFiles(): { dir: string; modelPath: string; metaPath: string } | null {
  for (const dir of getCandidateModelDirs()) {
    const modelPath = path.join(dir, KHMER_TTS_V3_FILENAME);
    const metaPath = path.join(dir, KHMER_TTS_V3_META_FILENAME);
    try {
      if (
        fs.existsSync(metaPath) &&
        fs.existsSync(modelPath) &&
        fs.statSync(modelPath).size > 1_000_000
      ) {
        return { dir, modelPath, metaPath };
      }
    } catch {
      // ignore unreadable cache directory
    }
  }
  return null;
}

async function downloadFileWithRetry(url: string, destPath: string): Promise<void> {
  const tmpPath = `${destPath}.tmp-${process.pid}-${Date.now()}`;
  const headers: Record<string, string> = {};
  if (process.env.HF_TOKEN?.trim()) {
    headers.Authorization = `Bearer ${process.env.HF_TOKEN.trim()}`;
  }

  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const resp = await fetch(url, { headers });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status} downloading ${path.basename(destPath)}`);
      }
      const data = Buffer.from(await resp.arrayBuffer());
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      fs.writeFileSync(tmpPath, data);
      fs.renameSync(tmpPath, destPath);
      return;
    } catch (err) {
      lastErr = err;
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      } catch {
        // ignore cleanup error
      }
      const msg = err instanceof Error ? err.message : String(err);
      if (
        attempt === 0 &&
        /\b(429|502|503|504)\b|rate\s*exceeded|rate\s*limit|too many requests|fetch failed|timeout/i.test(
          msg
        )
      ) {
        await new Promise((r) => setTimeout(r, 1800));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

interface LoadedV3Engine {
  session: ort.InferenceSession;
  meta: KhmerTtsV3Meta;
  sampleRate: number;
  inputNames: string[];
  outputName: string;
}

let loadedEngine: LoadedV3Engine | null = null;
let loadPromise: Promise<LoadedV3Engine> | null = null;
let activeStatus: KhmerTtsV3Status = {
  status: "idle",
  ready: false,
  repoId: KHMER_TTS_V3_REPO,
  modelFile: KHMER_TTS_V3_FILENAME,
  license: KHMER_TTS_V3_LICENSE,
  attribution: KHMER_TTS_V3_ATTRIBUTION,
  sampleRate: KHMER_TTS_V3_SAMPLE_RATE,
  cachedOnDisk: false,
};

// Serializes ONNX CPU inference so concurrent requests stay fast & memory-safe
let inferenceQueue: Promise<unknown> = Promise.resolve();
function runSerialized<T>(fn: () => Promise<T>): Promise<T> {
  const next = inferenceQueue.then(fn, fn);
  inferenceQueue = next.catch(() => undefined);
  return next;
}

export function getKhmerTtsV3Status(): KhmerTtsV3Status {
  const cached = Boolean(loadedEngine || findCachedFiles());
  return {
    ...activeStatus,
    ready: Boolean(loadedEngine),
    cachedOnDisk: cached,
  };
}

async function ensureKhmerTtsV3Loaded(): Promise<LoadedV3Engine> {
  if (loadedEngine) return loadedEngine;
  if (loadPromise) return loadPromise;

  activeStatus = {
    ...activeStatus,
    status: "loading",
    ready: false,
    error: undefined,
  };

  loadPromise = (async () => {
    const t0 = Date.now();
    try {
      let cached = findCachedFiles();
      if (!cached) {
        const targetDir = path.join(
          os.tmpdir(),
          "apsaradub-hf-cache",
          ...KHMER_TTS_V3_REPO.split("/")
        );
        const metaPath = path.join(targetDir, KHMER_TTS_V3_META_FILENAME);
        const modelPath = path.join(targetDir, KHMER_TTS_V3_FILENAME);
        if (!fs.existsSync(metaPath)) {
          await downloadFileWithRetry(META_DOWNLOAD_URL, metaPath);
        }
        if (!fs.existsSync(modelPath) || fs.statSync(modelPath).size <= 1_000_000) {
          await downloadFileWithRetry(MODEL_DOWNLOAD_URL, modelPath);
        }
        cached = { dir: targetDir, modelPath, metaPath };
      }

      const meta = JSON.parse(
        fs.readFileSync(cached.metaPath, "utf8")
      ) as KhmerTtsV3Meta;
      if (!Array.isArray(meta.vocab) || meta.vocab.length === 0) {
        throw new Error("tts_meta.json របស់ Khmer TTS v3 មិនត្រឹមត្រូវទេ។");
      }

      const intraOpNumThreads = Math.max(1, Math.min(8, os.cpus().length || 2));
      const session = await ort.InferenceSession.create(cached.modelPath, {
        intraOpNumThreads,
      });

      const sampleRate =
        Number.isFinite(Number(meta.sample_rate)) && Number(meta.sample_rate) >= 8000
          ? Number(meta.sample_rate)
          : KHMER_TTS_V3_SAMPLE_RATE;

      const engine: LoadedV3Engine = {
        session,
        meta,
        sampleRate,
        inputNames: [...session.inputNames],
        outputName: session.outputNames[0] || "y",
      };

      loadedEngine = engine;
      activeStatus = {
        status: "ready",
        ready: true,
        repoId: KHMER_TTS_V3_REPO,
        modelFile: KHMER_TTS_V3_FILENAME,
        license: KHMER_TTS_V3_LICENSE,
        attribution: KHMER_TTS_V3_ATTRIBUTION,
        sampleRate,
        cachedOnDisk: true,
        lastLoadMs: Date.now() - t0,
      };
      return engine;
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "មិនអាចផ្ទុក Khmer TTS v3 បានទេ។";
      activeStatus = {
        ...activeStatus,
        status: "error",
        ready: false,
        error: msg,
      };
      throw new Error(msg);
    } finally {
      loadPromise = null;
    }
  })();

  return loadPromise;
}

export async function warmKhmerTtsV3(): Promise<KhmerTtsV3Status> {
  try {
    await ensureKhmerTtsV3Loaded();
  } catch {
    // Error is recorded inside status
  }
  return getKhmerTtsV3Status();
}

function resampleLinearMono(
  input: Float32Array,
  fromRate: number,
  toRate: number
): Float32Array {
  if (fromRate === toRate || input.length === 0) return input;
  const ratio = fromRate / toRate;
  const outLen = Math.max(1, Math.round(input.length / ratio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const a = input[idx] || 0;
    const b = input[Math.min(input.length - 1, idx + 1)] || a;
    out[i] = a + (b - a) * frac;
  }
  return out;
}

async function upsampleV3To48kWav(
  pcm: Float32Array,
  sourceRate: number,
  speedRate = 1.0
): Promise<Buffer> {
  const wavSrc = encodeFloat32V3ToMono16Wav(pcm, sourceRate);
  const clampedSpeed = Math.max(0.75, Math.min(1.35, Number(speedRate) || 1.0));
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "apsaradub-v3-"));
  const inPath = path.join(tmpDir, "v3_in.wav");
  const outPath = path.join(tmpDir, "v3_48k.wav");

  try {
    fs.writeFileSync(inPath, wavSrc);
    const filters = [
      // Gentle broadcast polish preserving the 22.05kHz female voice clarity
      "highpass=f=60",
      "lowpass=f=10500",
      ...(Math.abs(clampedSpeed - 1.0) >= 0.02
        ? [`atempo=${clampedSpeed.toFixed(3)}`]
        : []),
    ];
    await execFileAsync(
      "ffmpeg",
      [
        "-y",
        "-i",
        inPath,
        "-af",
        filters.join(","),
        "-ar",
        String(KHMER_TTS_V3_OUTPUT_SAMPLE_RATE),
        "-ac",
        "1",
        "-c:a",
        "pcm_s16le",
        outPath,
      ],
      { timeout: 20000 }
    );
    return fs.readFileSync(outPath);
  } catch {
    const up = resampleLinearMono(
      pcm,
      sourceRate,
      KHMER_TTS_V3_OUTPUT_SAMPLE_RATE
    );
    return encodeFloat32V3ToMono16Wav(up, KHMER_TTS_V3_OUTPUT_SAMPLE_RATE);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function renderExpressiveV3To48kWav(
  parts: Array<{ pcm: Float32Array; profile: KhmerV3ProsodyProfile }>,
  sourceRate: number
): Promise<Buffer> {
  const masterProfile = parts[0].profile;
  const masterChain = buildKhmerV3MasteringFilterChain(masterProfile);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "apsaradub-v3-"));
  const outPath = path.join(tmpDir, "v3_48k.wav");

  try {
    const inputArgs: string[] = [];
    const filterStages: string[] = [];
    const concatInputs: string[] = [];

    for (let i = 0; i < parts.length; i++) {
      const partPath = path.join(tmpDir, `chunk_${i}.wav`);
      fs.writeFileSync(partPath, encodeFloat32V3ToMono16Wav(parts[i].pcm, sourceRate));
      inputArgs.push("-i", partPath);

      const chunkDur = Math.max(0.05, parts[i].pcm.length / sourceRate);
      const fadeOutDur = Math.min(0.036, Math.max(0.012, chunkDur * 0.14));
      const fadeOutStart = Math.max(0.01, chunkDur - fadeOutDur);
      const prosodyAf = buildKhmerV3ChunkProsodyFilter(parts[i].profile);
      const padSec =
        i < parts.length - 1 ? (parts[i].profile.pauseAfterMs / 1000).toFixed(3) : "0.000";
      const stageOut = `[p${i}]`;
      const extraPad = i < parts.length - 1 ? `,apad=pad_dur=${padSec}` : "";
      filterStages.push(
        `[${i}:a]afade=t=in:st=0:d=0.018:curve=esin,afade=t=out:st=${fadeOutStart.toFixed(3)}:d=${fadeOutDur.toFixed(3)}:curve=esin,${prosodyAf}${extraPad}${stageOut}`
      );
      concatInputs.push(stageOut);
    }

    const filterComplex =
      parts.length === 1
        ? `${filterStages[0].replace(/\[p0\]$/, "")},${masterChain}[outa]`
        : `${filterStages.join(";")};${concatInputs.join("")}concat=n=${parts.length}:v=0:a=1,${masterChain}[outa]`;

    await execFileAsync(
      "ffmpeg",
      [
        "-y",
        ...inputArgs,
        "-filter_complex",
        filterComplex,
        "-map",
        "[outa]",
        "-ar",
        String(KHMER_TTS_V3_OUTPUT_SAMPLE_RATE),
        "-ac",
        "1",
        "-c:a",
        "pcm_s16le",
        outPath,
      ],
      { timeout: 25000 }
    );
    return fs.readFileSync(outPath);
  } catch {
    const joined = concatFloat32V3WithPause(
      parts.map((p) => p.pcm),
      sourceRate,
      masterProfile.pauseAfterMs
    );
    return upsampleV3To48kWav(joined, sourceRate, masterProfile.tempo);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export interface KhmerTtsV3SynthesizeResult {
  wavBuffer: Buffer;
  durationSec: number;
  engineUsed: string;
  license: string;
  attribution: string;
  chunksSynthesized: number;
}

/**
 * Synthesizes warm, sweet, expressive female Khmer speech locally via `khmer_tts_v3.onnx`
 * (CC-BY-SA-4.0 · DDD-Cambodia / sengtha/khmer-tts-female-v2) with formant-preserving
 * phrase contours, punctuation-aware breath pauses, and broadcast vocal mastering.
 * Returns a broadcast-ready 48kHz 16-bit mono PCM WAV buffer.
 */
export async function synthesizeWithKhmerTtsV3(params: {
  text: string;
  maxChunkChars?: number;
  pauseMs?: number;
  speedRate?: number;
  emotion?: string;
  preset?: string;
  breathLevel?: string;
}): Promise<KhmerTtsV3SynthesizeResult> {
  const phraseSegments = splitKhmerPhrasesWithContours(
    params.text,
    params.maxChunkChars ?? 72
  );
  if (phraseSegments.length === 0) {
    throw new Error("មិនមានអត្ថបទសម្រាប់ Khmer TTS v3 ទេ។");
  }

  return runSerialized(async () => {
    const engine = await ensureKhmerTtsV3Loaded();
    const expressiveParts: Array<{ pcm: Float32Array; profile: KhmerV3ProsodyProfile }> = [];
    const xName = engine.inputNames[0] || "x";
    const lenName = engine.inputNames[1] || "x_lengths";

    for (let idx = 0; idx < phraseSegments.length; idx++) {
      const seg = phraseSegments[idx];
      const tokenIds = tokenizeForKhmerTtsV3(seg.text, engine.meta);
      if (tokenIds.length === 0) continue;

      const x = new ort.Tensor(
        "int64",
        BigInt64Array.from(tokenIds.map(BigInt)),
        [1, tokenIds.length]
      );
      const xLen = new ort.Tensor(
        "int64",
        BigInt64Array.from([BigInt(tokenIds.length)]),
        [1]
      );

      const outputs = await engine.session.run({ [xName]: x, [lenName]: xLen });
      const rawData = outputs[engine.outputName]?.data;
      if (!rawData || rawData.length < 160) continue;
      const speechF32 =
        rawData instanceof Float32Array
          ? rawData
          : Float32Array.from(rawData as ArrayLike<number>);
      const profile = computeKhmerV3ChunkProsody({
        text: seg.text,
        emotion: params.emotion,
        preset: params.preset,
        breathLevel: params.breathLevel,
        endPunctuation: seg.endPunctuation,
        chunkIndex: idx,
        totalChunks: phraseSegments.length,
        speedRate: params.speedRate ?? 1.0,
      });
      if (typeof params.pauseMs === "number" && Number.isFinite(params.pauseMs)) {
        profile.pauseAfterMs = Math.max(60, Math.min(400, Math.round(params.pauseMs)));
      }

      expressiveParts.push({ pcm: speechF32, profile });
    }

    if (expressiveParts.length === 0) {
      throw new Error("Khmer TTS v3 មិនបានបង្កើតរលកសំឡេងទេ។");
    }

    const wavBuffer = await renderExpressiveV3To48kWav(
      expressiveParts,
      engine.sampleRate
    );
    const totalSamples = Math.max(0, Math.floor((wavBuffer.length - 44) / 2));
    const durationSec = totalSamples / KHMER_TTS_V3_OUTPUT_SAMPLE_RATE;

    return {
      wavBuffer,
      durationSec,
      engineUsed: "khmer-tts-v3",
      license: KHMER_TTS_V3_LICENSE,
      attribution: KHMER_TTS_V3_ATTRIBUTION,
      chunksSynthesized: expressiveParts.length,
    };
  });
}
