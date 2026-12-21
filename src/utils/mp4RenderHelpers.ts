export interface DuckingInterval {
  startSec: number;
  endSec: number;
}

export function shouldUseAnonymousCors(url: string | null | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim().toLowerCase();
  if (
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("/")
  ) {
    return false;
  }
  return true;
}

export function decodeBase64AudioBytes(rawBase64: string | null | undefined): Uint8Array | null {
  if (!rawBase64 || typeof rawBase64 !== "string") return null;
  let clean = rawBase64.trim();
  if (!clean) return null;

  // Strip optional data URI prefix (e.g. "data:audio/wav;base64,...")
  const commaIdx = clean.indexOf(",");
  if (commaIdx !== -1 && clean.slice(0, commaIdx).toLowerCase().includes("base64")) {
    clean = clean.slice(commaIdx + 1);
  }
  clean = clean.replace(/\s+/g, "");
  if (!clean) return null;

  try {
    const bin = atob(clean);
    if (bin.length === 0) return null;
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export function normalizeCuePlaybackTiming(params: {
  startSec: number;
  endSec: number;
  audioDurationSec: number;
  totalDurationSec: number;
  fitToCue?: boolean;
  preserveSteadyPace?: boolean;
}): {
  playStart: number;
  playEnd: number;
  rate: number;
  playedDur: number;
} | null {
  const {
    startSec,
    endSec,
    audioDurationSec,
    totalDurationSec,
    fitToCue = false,
    preserveSteadyPace = false,
  } = params;

  if (!Number.isFinite(audioDurationSec) || audioDurationSec <= 0.01) return null;
  if (!Number.isFinite(totalDurationSec) || totalDurationSec <= 0) return null;

  const safeStart = Number.isFinite(startSec) ? Math.max(0, startSec) : 0;
  if (safeStart >= totalDurationSec) return null;

  const safeEnd =
    Number.isFinite(endSec) && endSec > safeStart ? endSec : safeStart + audioDurationSec;
  const cueDur = Math.max(0.4, safeEnd - safeStart);

  let rate = 1.0;
  if (!preserveSteadyPace && fitToCue) {
    rate = Math.min(1.42, Math.max(0.92, audioDurationSec / cueDur));
  }
  const playedDur = audioDurationSec / rate;
  const playEnd = Math.min(totalDurationSec, safeStart + playedDur);
  return { playStart: safeStart, playEnd, rate, playedDur };
}

export function mergeDuckingIntervals(
  intervals: DuckingInterval[],
  minGapSec = 0.22
): DuckingInterval[] {
  const sorted = intervals
    .filter(
      (iv) =>
        Number.isFinite(iv.startSec) &&
        Number.isFinite(iv.endSec) &&
        iv.endSec > iv.startSec
    )
    .map((iv) => ({
      startSec: Math.max(0, iv.startSec),
      endSec: Math.max(0, iv.endSec),
    }))
    .sort((a, b) => a.startSec - b.startSec);

  if (sorted.length === 0) return [];
  const merged: DuckingInterval[] = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    const prev = merged[merged.length - 1];
    const cur = sorted[i];
    if (cur.startSec <= prev.endSec + minGapSec) {
      prev.endSec = Math.max(prev.endSec, cur.endSec);
    } else {
      merged.push(cur);
    }
  }
  return merged;
}

export function wrapSubtitleLines(
  text: string,
  maxWidth: number,
  measureFn: (s: string) => number,
  maxLines = 3
): string[] {
  const clean = (text || "").trim();
  if (!clean) return [];
  if (!Number.isFinite(maxWidth) || maxWidth <= 0) return [clean];

  const paragraphs = clean.split(/\r?\n/);
  const lines: string[] = [];

  const SegmenterCtor = (
    Intl as unknown as {
      Segmenter?: new (
        locale: string,
        opts: { granularity: "word" | "grapheme" }
      ) => { segment: (input: string) => Iterable<{ segment: string }> };
    }
  ).Segmenter;

  const tokenizeWords = (input: string): string[] => {
    if (SegmenterCtor) {
      const seg = new SegmenterCtor("km", { granularity: "word" });
      return Array.from(seg.segment(input), (s) => s.segment);
    }
    return input.split(/(\s+)/);
  };

  const splitOversizedToken = (token: string): string[] => {
    const parts: string[] = [];
    const graphemes = SegmenterCtor
      ? Array.from(
          new SegmenterCtor("km", { granularity: "grapheme" }).segment(token),
          (s) => s.segment
        )
      : Array.from(token);
    let cur = "";
    for (const g of graphemes) {
      const cand = cur + g;
      if (cur && measureFn(cand) > maxWidth) {
        parts.push(cur);
        cur = g;
      } else {
        cur = cand;
      }
    }
    if (cur) parts.push(cur);
    return parts;
  };

  for (const para of paragraphs) {
    const p = para.trim();
    if (!p) continue;
    if (measureFn(p) <= maxWidth) {
      lines.push(p);
      continue;
    }

    const tokens = tokenizeWords(p);
    let current = "";
    for (const tok of tokens) {
      const candidate = current + tok;
      if (current && measureFn(candidate.trimEnd()) > maxWidth) {
        lines.push(current.trim());
        current = tok.trimStart();
      } else {
        current = candidate;
      }
      if (current.trim() && measureFn(current.trim()) > maxWidth) {
        const subParts = splitOversizedToken(current.trim());
        for (let i = 0; i < subParts.length - 1; i++) {
          lines.push(subParts[i]);
        }
        current = subParts[subParts.length - 1] || "";
      }
    }
    if (current.trim()) {
      lines.push(current.trim());
    }
  }

  return lines.slice(0, Math.max(1, maxLines));
}

export function extractMatrixRotationDeg(
  matrix?: Int32Array | Uint32Array | number[] | null
): number {
  if (!matrix || matrix.length < 2) return 0;
  const toSigned32 = (v: number) => (v > 0x7fffffff ? v - 0x100000000 : v);
  const a = toSigned32(matrix[0]) / 65536;
  const b = toSigned32(matrix[1]) / 65536;
  if (!Number.isFinite(a) || !Number.isFinite(b) || (a === 0 && b === 0)) {
    return 0;
  }
  const raw = Math.round((Math.atan2(b, a) * 180) / Math.PI);
  const norm = ((raw % 360) + 360) % 360;
  if (Math.abs(norm - 90) <= 5) return 90;
  if (Math.abs(norm - 180) <= 5) return 180;
  if (Math.abs(norm - 270) <= 5) return 270;
  return 0;
}

export function toExactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  if (bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength) {
    return bytes.buffer as ArrayBuffer;
  }
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

export function tagAudioEncoderError(err: unknown, fallback = "Encoding failed"): Error {
  const rawMsg =
    err instanceof Error && err.message ? err.message : fallback;
  if (rawMsg.includes("AudioEncoder")) {
    return err instanceof Error ? err : new Error(rawMsg);
  }
  return new Error(`AudioEncoder: ${rawMsg}`);
}

export function isAudioEncoderError(err: unknown): boolean {
  return err instanceof Error && err.message.includes("AudioEncoder");
}
