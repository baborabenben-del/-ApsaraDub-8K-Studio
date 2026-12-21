export interface ListenPercentInput {
  mode: "file" | "live" | "synthesize" | "render";
  completedChunks?: number;
  totalChunks?: number;
  liveLevel?: number;
}

export interface ListenCircleGeometry {
  cx: number;
  cy: number;
  ringR: number;
  outerHaloR: number;
  innerHairR: number;
  innerDiscR: number;
  dollSizePx: number;
  pctFontPx: number;
  unitFontPx: number;
}

export function computeListenDisplayPercent(input: ListenPercentInput): number {
  const hasChunks =
    typeof input.totalChunks === "number" &&
    Number.isFinite(input.totalChunks) &&
    input.totalChunks > 0;
  if (hasChunks) {
    const done = Number.isFinite(input.completedChunks)
      ? Math.max(0, input.completedChunks ?? 0)
      : 0;
    return Math.min(100, Math.max(0, Math.round((done / input.totalChunks!) * 100)));
  }
  if (input.mode === "live") {
    const lvl = Number.isFinite(input.liveLevel) ? input.liveLevel ?? 0 : 0;
    return Math.min(100, Math.max(0, Math.round(lvl * 100)));
  }
  return 0;
}

export function computeListenCircleGeometry(
  rawWidth: number,
  rawHeight: number
): ListenCircleGeometry {
  const width = Math.max(240, Number.isFinite(rawWidth) ? rawWidth : 640);
  const height = Math.max(180, Number.isFinite(rawHeight) ? rawHeight : 360);
  const minDim = Math.min(width, height);

  // Reserve top bar (~44px) and bottom headline/status area (~24% of height)
  const usableHeight = Math.max(120, height * 0.62);
  const maxRingByHeight = usableHeight * 0.48;
  const maxRingByWidth = width * 0.34;
  const ringR = Math.round(
    Math.max(66, Math.min(156, minDim * 0.275, maxRingByHeight, maxRingByWidth))
  );

  const cx = width * 0.5;
  // Slightly above center so outer ring ticks clear the 3-line bottom caption block cleanly
  const cy = Math.max(ringR + 46, height * 0.425);
  const innerDiscR = Math.max(58, ringR - 7);
  const outerHaloR = ringR * 1.13;
  const innerHairR = ringR * 0.895;

  // Size doll mascot & large percentage numeral to sit harmoniously inside the inner circle
  const dollSizePx = Math.round(Math.max(58, Math.min(136, innerDiscR * 0.92)));
  const pctFontPx = Math.round(Math.max(30, Math.min(62, innerDiscR * 0.42)));
  const unitFontPx = Math.round(Math.max(16, Math.min(30, pctFontPx * 0.5)));

  return {
    cx,
    cy,
    ringR,
    outerHaloR,
    innerHairR,
    innerDiscR,
    dollSizePx,
    pctFontPx,
    unitFontPx,
  };
}
