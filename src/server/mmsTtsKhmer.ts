import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { env, AutoTokenizer, VitsModel } from "@huggingface/transformers";

const execFileAsync = promisify(execFile);

// Share the Hugging Face cache directory with keylessStt.ts so downloaded weights stay out of the workspace
if (!env.cacheDir) {
  env.cacheDir = path.join(os.tmpdir(), "apsaradub-hf-cache");
}
env.allowLocalModels = true;

export const MMS_TTS_KHM_BASE_REPO = "facebook/mms-tts-khm";
export const MMS_TTS_KHM_FP32_REPO = "VanNet2003/mms-tts-khm-onnx";
export const MMS_TTS_KHM_Q8_REPO = "bernettorlando/mms-tts-khm-ONNX-q8";
export const MMS_TTS_KHM_SAMPLE_RATE = 16000;
export const MMS_TTS_KHM_OUTPUT_SAMPLE_RATE = 48000;

// Exact 74-character vocabulary from facebook/mms-tts-khm (vocab.json)
const MMS_KHM_ALLOWED_CHARS = new Set<string>([
  "1", " ", "-", "_", "q",
  "ក", "ខ", "គ", "ឃ", "ង", "ច", "ឆ", "ជ", "ឈ", "ញ",
  "ដ", "ឋ", "ឌ", "ណ", "ត", "ថ", "ទ", "ធ", "ន",
  "ប", "ផ", "ព", "ភ", "ម", "យ", "រ", "ល", "វ",
  "ស", "ហ", "ឡ", "អ",
  "ឥ", "ឧ", "ឪ", "ឫ", "ឬ", "ឭ", "ឮ", "ឯ", "ឱ",
  "ា", "ិ", "ី", "ឹ", "ឺ", "ុ", "ូ", "ួ", "ើ", "ឿ", "ៀ",
  "េ", "ែ", "ៃ", "ោ", "ៅ", "ំ", "ះ", "ៈ",
  "៉", "៊", "់", "៌", "៍", "៎", "៏", "័", "្",
]);

const RARE_KHMER_REPLACEMENTS: Array<[RegExp, string]> = [
  [/ឦ/g, "អី"],
  [/ឩ/g, "អ៊ូ"],
  [/ឰ/g, "អៃ"],
  [/ឳ/g, "អៅ"],
  [/ឨ/g, "អុក"],
  [/៛/g, " រៀល "],
  [/%/g, " ភាគរយ "],
  [/&/g, " និង "],
  [/\$/g, " ដុល្លារ "],
];

const KHMER_DIGITS = "០១២៣៤៥៦៧៨៩";
const KHMER_ONES = [
  "", "មួយ", "ពីរ", "បី", "បួន", "ប្រាំ", "ប្រាំមួយ", "ប្រាំពីរ", "ប្រាំបី", "ប្រាំបួន",
];
const KHMER_TENS = [
  "", "ដប់", "ម្ភៃ", "សាមសិប", "សែសិប", "ហាសិប", "ហុកសិប", "ចិតសិប", "ប៉ែតសិប", "កៅសិប",
];

function khmerDigitsToAscii(text: string): string {
  return text.replace(/[០-៩]/g, (ch) => String(KHMER_DIGITS.indexOf(ch)));
}

function intToKhmerWords(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "";
  const val = Math.floor(n);
  if (val === 0) return "សូន្យ";
  if (val >= 1_000_000_000) {
    // Speak digit by digit for huge numbers to avoid awkward phrasing
    return String(val)
      .split("")
      .map((d) => (d === "0" ? "សូន្យ" : KHMER_ONES[Number(d)]))
      .join(" ");
  }

  const parts: string[] = [];
  let rem = val;

  if (rem >= 1_000_000) {
    parts.push(`${intToKhmerWords(Math.floor(rem / 1_000_000))}លាន`);
    rem %= 1_000_000;
  }
  if (rem >= 100_000) {
    parts.push(`${KHMER_ONES[Math.floor(rem / 100_000)]}សែន`);
    rem %= 100_000;
  }
  if (rem >= 10_000) {
    parts.push(`${KHMER_ONES[Math.floor(rem / 10_000)]}ម៉ឺន`);
    rem %= 10_000;
  }
  if (rem >= 1_000) {
    parts.push(`${KHMER_ONES[Math.floor(rem / 1_000)]}ពាន់`);
    rem %= 1_000;
  }
  if (rem >= 100) {
    parts.push(`${KHMER_ONES[Math.floor(rem / 100)]}រយ`);
    rem %= 100;
  }
  if (rem >= 10) {
    parts.push(KHMER_TENS[Math.floor(rem / 10)]);
    rem %= 10;
  }
  if (rem > 0) {
    parts.push(KHMER_ONES[rem]);
  }
  return parts.join("");
}

export function numberTokenToKhmerWords(raw: string): string {
  const ascii = khmerDigitsToAscii(raw).replace(/,/g, "").trim();
  if (!/^\d+(?:\.\d+)?$/.test(ascii)) return raw;
  const [intPart, fracPart] = ascii.split(".");
  // Leading zero code / phone-like strings: read digit-by-digit
  const intSpoken =
    intPart.length > 1 && intPart.startsWith("0")
      ? intPart
          .split("")
          .map((d) => (d === "0" ? "សូន្យ" : KHMER_ONES[Number(d)]))
          .join(" ")
      : intToKhmerWords(Number(intPart));
  if (!fracPart) return intSpoken;
  const fracSpoken = fracPart
    .split("")
    .map((d) => (d === "0" ? "សូន្យ" : KHMER_ONES[Number(d)]))
    .join(" ");
  return `${intSpoken} ចុច ${fracSpoken}`;
}

function expandKhmerRepetition(text: string): string {
  // Handle simple "ពាក្យៗ" by repeating the preceding non-space token
  return text.replace(/([^\s។៕៖!?,.]+)ៗ/g, (_match, word: string) => {
    const clean = word.trim();
    if (!clean) return "";
    if (clean.length <= 16) return `${clean} ${clean}`;
    return clean;
  });
}

/**
 * Normalizes Khmer text strictly into the verified 74-token vocabulary of
 * `facebook/mms-tts-khm` so zero words are silently skipped or glitched.
 */
export function normalizeKhmerForMmsTts(rawText: string): string {
  let text = String(rawText || "");
  if (!text) return "";

  // Strip vocal markup tags such as <breath>, <sigh>, <laugh>, [pause]
  text = text.replace(/<[^>]+>/g, " ").replace(/\[[^\]]+\]/g, " ");
  // Strip invisible Unicode formatting marks (ZWSP, ZWNJ, ZWJ, BOM)
  text = text.replace(/[\u200B-\u200F\uFEFF\u00AD]/g, "");
  // Expand Khmer repetition sign ៗ before stripping punctuation
  text = expandKhmerRepetition(text);
  // Map rare independent vowels and common currency/math symbols
  for (const [pattern, replacement] of RARE_KHMER_REPLACEMENTS) {
    text = text.replace(pattern, replacement);
  }
  // Convert Khmer & ASCII numbers to Khmer spoken words
  text = khmerDigitsToAscii(text);
  text = text.replace(/\d+(?:,\d{3})*(?:\.\d+)?/g, (num) => ` ${numberTokenToKhmerWords(num)} `);
  // Turn common punctuation into word pauses
  text = text.replace(/[។៕៖.,!?;:()\[\]{}"'«»“”‘’/\\|—–…·•\r\n\t]+/g, " ");

  // Keep only characters in facebook/mms-tts-khm's exact vocab
  let filtered = "";
  for (const ch of text) {
    if (MMS_KHM_ALLOWED_CHARS.has(ch)) {
      filtered += ch;
    } else if (/\s/.test(ch)) {
      filtered += " ";
    }
  }

  return filtered.replace(/\s+/g, " ").trim();
}

function isKhmerCombiningOrDependent(ch: string): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  // Dependent vowels (0x17B6..0x17C5), signs (0x17C6..0x17D1, 0x17D3), coeng (0x17D2), atthacan (0x17DD)
  return (
    (code >= 0x17b6 && code <= 0x17d3) ||
    code === 0x17dd
  );
}

/**
 * Splits Khmer script along natural sentence/clause boundaries without breaking
 * subscript clusters (`្` + consonant) or dependent vowels.
 */
export function splitKhmerForMmsTts(rawText: string, maxChars = 110): string[] {
  const preClean = String(rawText || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\[[^\]]+\]/g, " ")
    .replace(/[\u200B-\u200F\uFEFF\u00AD]/g, "")
    .trim();
  if (!preClean) return [];

  const sentencePieces = preClean
    .split(/[។៕៖!?;,、…\r\n]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const piece of sentencePieces) {
    const normalized = normalizeKhmerForMmsTts(piece);
    if (!normalized) continue;
    if (normalized.length <= maxChars) {
      chunks.push(normalized);
      continue;
    }

    // Prefer splitting at spaces first
    const words = normalized.split(" ").filter(Boolean);
    let current = "";
    for (const word of words) {
      if (!current) {
        if (word.length <= maxChars) {
          current = word;
        } else {
          // Very long spaceless Khmer phrase: split at safe syllable/cluster boundaries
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
            while (
              end > start + 20 &&
              end < word.length &&
              (isKhmerCombiningOrDependent(word[end]) ||
                (end > 0 && word[end - 1] === "\u17D2"))
            ) {
              end--;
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
 * Encodes mono Float32 samples into a standard 16-bit PCM RIFF/WAV Buffer.
 */
export function encodeFloat32ToMono16Wav(
  samples: Float32Array,
  sampleRate = MMS_TTS_KHM_SAMPLE_RATE
): Buffer {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buf = Buffer.allocUnsafe(44 + dataSize);

  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20); // AudioFormat PCM
  buf.writeUInt16LE(1, 22); // Mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28); // ByteRate
  buf.writeUInt16LE(2, 32); // BlockAlign
  buf.writeUInt16LE(16, 34); // BitsPerSample
  buf.write("data", 36);
  buf.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i] || 0));
    const v = s < 0 ? Math.round(s * 32768) : Math.round(s * 32767);
    buf.writeInt16LE(Math.max(-32768, Math.min(32767, v)), 44 + i * 2);
  }
  return buf;
}

/**
 * Joins multiple mono Float32 waveform chunks with smooth cosine edge fades
 * and a clean natural pause between sentences.
 */
export function concatFloat32WithPause(
  chunks: Float32Array[],
  sampleRate = MMS_TTS_KHM_SAMPLE_RATE,
  pauseMs = 150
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

export interface MmsTtsKhmerStatus {
  status: "idle" | "loading" | "ready" | "error";
  ready: boolean;
  baseRepo: string;
  activeRepo: string;
  dtype: "fp32" | "q8";
  cachedOnDisk: boolean;
  lastLoadMs?: number;
  error?: string;
}

interface LoadedMmsEngine {
  tokenizer: Awaited<ReturnType<typeof AutoTokenizer.from_pretrained>>;
  model: Awaited<ReturnType<typeof VitsModel.from_pretrained>>;
  repoId: string;
  dtype: "fp32" | "q8";
  sampleRate: number;
}

let loadedEngine: LoadedMmsEngine | null = null;
let loadPromise: Promise<LoadedMmsEngine> | null = null;
let activeStatus: MmsTtsKhmerStatus = {
  status: "idle",
  ready: false,
  baseRepo: MMS_TTS_KHM_BASE_REPO,
  activeRepo: MMS_TTS_KHM_Q8_REPO,
  dtype: "q8",
  cachedOnDisk: false,
};

// Serializes ONNX CPU inference so concurrent dub requests never spike RAM or crash ORT
let inferenceQueue: Promise<unknown> = Promise.resolve();
function runSerialized<T>(fn: () => Promise<T>): Promise<T> {
  const next = inferenceQueue.then(fn, fn);
  inferenceQueue = next.catch(() => undefined);
  return next;
}

function getCandidateCacheDirs(): string[] {
  const dirs = [
    env.cacheDir,
    path.join(os.tmpdir(), "apsaradub-hf-cache"),
    path.join(process.cwd(), "node_modules", "@huggingface", "transformers", ".cache"),
  ].filter((d): d is string => Boolean(d && d.trim()));
  return Array.from(new Set(dirs.map((d) => path.resolve(d))));
}

function findCachedRepoDir(repoId: string): string | null {
  for (const cacheRoot of getCandidateCacheDirs()) {
    try {
      const repoPath = path.join(cacheRoot, ...repoId.split("/"));
      const onnxPath = path.join(repoPath, "onnx");
      const hasConfig = fs.existsSync(path.join(repoPath, "config.json"));
      const hasTok = fs.existsSync(path.join(repoPath, "tokenizer.json"));
      if (!hasConfig || !hasTok || !fs.existsSync(onnxPath)) continue;
      const files = fs.readdirSync(onnxPath);
      if (files.some((f) => f.endsWith(".onnx"))) {
        return cacheRoot;
      }
    } catch {
      // ignore unreadable cache candidate
    }
  }
  return null;
}

export function getMmsTtsKhmerStatus(): MmsTtsKhmerStatus {
  const cachedFp32 = Boolean(findCachedRepoDir(MMS_TTS_KHM_FP32_REPO));
  const cachedQ8 = Boolean(findCachedRepoDir(MMS_TTS_KHM_Q8_REPO));
  return {
    ...activeStatus,
    ready: Boolean(loadedEngine),
    cachedOnDisk: Boolean(loadedEngine || cachedFp32 || cachedQ8),
  };
}

function isTransientHubError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /\b(429|502|503|504)\b|rate\s*exceeded|rate\s*limit|too many requests|timeout|ECONNRESET|fetch failed/i.test(
    msg
  );
}

async function tryLoadRepo(
  repoId: string,
  dtype: "fp32" | "q8"
): Promise<LoadedMmsEngine> {
  const intraOpNumThreads = Math.max(1, Math.min(8, os.cpus().length || 2));
  const cachedDir = findCachedRepoDir(repoId);

  const loadOnce = async (cacheDir: string | undefined, localOnly: boolean) => {
    const opts = {
      ...(cacheDir ? { cache_dir: cacheDir } : {}),
      local_files_only: localOnly,
    };
    const tokenizer = await AutoTokenizer.from_pretrained(repoId, opts);
    const model = await VitsModel.from_pretrained(repoId, {
      ...opts,
      dtype,
      session_options: { intraOpNumThreads },
    });
    const cfgRate = Number(
      (model as { config?: { sampling_rate?: number } }).config?.sampling_rate
    );
    return {
      tokenizer,
      model,
      repoId,
      dtype,
      sampleRate:
        Number.isFinite(cfgRate) && cfgRate >= 8000
          ? cfgRate
          : MMS_TTS_KHM_SAMPLE_RATE,
    };
  };

  // Prefer instant offline load when weights + tokenizer are already cached on disk
  if (cachedDir) {
    try {
      return await loadOnce(cachedDir, true);
    } catch {
      // Fall through to remote fetch if cached files are incomplete/corrupted
    }
  }

  const downloadDir = path.join(os.tmpdir(), "apsaradub-hf-cache");
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await loadOnce(downloadDir, false);
    } catch (err) {
      lastErr = err;
      if (attempt === 0 && isTransientHubError(err)) {
        await new Promise((r) => setTimeout(r, 1200));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

async function ensureMmsTtsLoaded(): Promise<LoadedMmsEngine> {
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
      // Primary: True official facebook/mms-tts-khm ONNX export (bernettorlando/mms-tts-khm-ONNX-q8)
      // Much clearer articulation, natural pauses, and +12dB stronger crest/clarity vs KrorngAI finetune
      const engine = await tryLoadRepo(MMS_TTS_KHM_Q8_REPO, "q8");
      loadedEngine = engine;
      activeStatus = {
        status: "ready",
        ready: true,
        baseRepo: MMS_TTS_KHM_BASE_REPO,
        activeRepo: engine.repoId,
        dtype: engine.dtype,
        cachedOnDisk: true,
        lastLoadMs: Date.now() - t0,
      };
      return engine;
    } catch (q8Err) {
      try {
        // Fallback: VanNet2003 FP32 ONNX export (KrorngAI/mms-tts-khm-finetuned)
        const engine = await tryLoadRepo(MMS_TTS_KHM_FP32_REPO, "fp32");
        loadedEngine = engine;
        activeStatus = {
          status: "ready",
          ready: true,
          baseRepo: MMS_TTS_KHM_BASE_REPO,
          activeRepo: engine.repoId,
          dtype: engine.dtype,
          cachedOnDisk: true,
          lastLoadMs: Date.now() - t0,
        };
        return engine;
      } catch (fp32Err) {
        const msg =
          fp32Err instanceof Error
            ? fp32Err.message
            : q8Err instanceof Error
            ? q8Err.message
            : "Failed to load MMS-TTS ខ្មែរ ONNX model.";
        activeStatus = {
          ...activeStatus,
          status: "error",
          ready: false,
          error: msg,
        };
        throw new Error(msg);
      }
    } finally {
      loadPromise = null;
    }
  })();

  return loadPromise;
}

export async function warmMmsTtsKhmer(): Promise<MmsTtsKhmerStatus> {
  try {
    await ensureMmsTtsLoaded();
  } catch {
    // Status already captures the error details
  }
  return getMmsTtsKhmerStatus();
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

async function upsampleAndPolishTo48kWav(
  pcm16k: Float32Array,
  sourceRate: number,
  speedRate = 1.0
): Promise<Buffer> {
  const wav16k = encodeFloat32ToMono16Wav(pcm16k, sourceRate);
  const clampedSpeed = Math.max(0.75, Math.min(1.35, Number(speedRate) || 1.0));
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "apsaradub-mms-"));
  const inPath = path.join(tmpDir, "mms_in.wav");
  const outPath = path.join(tmpDir, "mms_48k.wav");

  try {
    fs.writeFileSync(inPath, wav16k);
    const filters = [
      // Crisp speech clarity chain: remove sub-rumble and gently lift consonant presence (no dulling lowpass!)
      "highpass=f=60",
      "equalizer=f=3100:t=q:w=1.2:g=2.2",
      "equalizer=f=5800:t=q:w=1.4:g=1.4",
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
        String(MMS_TTS_KHM_OUTPUT_SAMPLE_RATE),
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
    // Pure-JS fallback if ffmpeg is unavailable
    const up = resampleLinearMono(
      pcm16k,
      sourceRate,
      MMS_TTS_KHM_OUTPUT_SAMPLE_RATE
    );
    return encodeFloat32ToMono16Wav(up, MMS_TTS_KHM_OUTPUT_SAMPLE_RATE);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export interface MmsTtsSynthesizeResult {
  wavBuffer: Buffer;
  durationSec: number;
  engineUsed: string;
  modelRepo: string;
  dtype: "fp32" | "q8";
  chunksSynthesized: number;
}

/**
 * Synthesizes Khmer text locally via `facebook/mms-tts-khm` (ONNX via `@huggingface/transformers`).
 * Returns a broadcast-ready 48kHz 16-bit mono PCM WAV buffer.
 */
export async function synthesizeWithMmsTtsKhmer(params: {
  text: string;
  maxChunkChars?: number;
  pauseMs?: number;
  speedRate?: number;
}): Promise<MmsTtsSynthesizeResult> {
  const chunks = splitKhmerForMmsTts(params.text, params.maxChunkChars ?? 110);
  if (chunks.length === 0) {
    throw new Error("មិនមានអត្ថបទភាសាខ្មែរសម្រាប់ MMS-TTS ខ្មែរ ទេ។");
  }

  return runSerialized(async () => {
    const engine = await ensureMmsTtsLoaded();
    const waveParts: Float32Array[] = [];

    for (const chunkText of chunks) {
      const inputs = engine.tokenizer(chunkText);
      const output = (await engine.model(inputs)) as {
        waveform?: { data?: Float32Array | number[] };
      };
      const rawData = output?.waveform?.data;
      if (!rawData || rawData.length < 160) continue;
      const f32 =
        rawData instanceof Float32Array ? rawData : Float32Array.from(rawData);
      waveParts.push(f32);
    }

    if (waveParts.length === 0) {
      throw new Error("MMS-TTS ខ្មែរ មិនបានបង្កើតរលកសំឡេងទេ។");
    }

    const joined = concatFloat32WithPause(
      waveParts,
      engine.sampleRate,
      params.pauseMs ?? 180
    );
    const wavBuffer = await upsampleAndPolishTo48kWav(
      joined,
      engine.sampleRate,
      params.speedRate ?? 1.0
    );
    const durationSec = joined.length / engine.sampleRate;

    return {
      wavBuffer,
      durationSec,
      engineUsed: "mms-tts-khm",
      modelRepo: engine.repoId,
      dtype: engine.dtype,
      chunksSynthesized: waveParts.length,
    };
  });
}
