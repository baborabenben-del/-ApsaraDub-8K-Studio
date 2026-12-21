import test from "node:test";
import assert from "node:assert/strict";
import {
  decodeBase64AudioBytes,
  extractMatrixRotationDeg,
  isAudioEncoderError,
  mergeDuckingIntervals,
  normalizeCuePlaybackTiming,
  shouldUseAnonymousCors,
  tagAudioEncoderError,
  toExactArrayBuffer,
  wrapSubtitleLines,
} from "./mp4RenderHelpers";

test("shouldUseAnonymousCors skips blob, data, and same-origin relative URLs", () => {
  assert.equal(shouldUseAnonymousCors("blob:http://localhost:3000/abc"), false);
  assert.equal(shouldUseAnonymousCors("data:image/png;base64,iVBOR"), false);
  assert.equal(shouldUseAnonymousCors("/api/media/video.mp4"), false);
  assert.equal(shouldUseAnonymousCors("https://cdn.example.com/logo.png"), true);
  assert.equal(shouldUseAnonymousCors(null), false);
});

test("decodeBase64AudioBytes handles raw base64, data URL prefixes, whitespace, and invalid inputs", () => {
  const raw = Buffer.from("RIFFtestWAVE").toString("base64");
  const fromRaw = decodeBase64AudioBytes(raw);
  assert.ok(fromRaw);
  assert.equal(Buffer.from(fromRaw).toString("utf8"), "RIFFtestWAVE");

  const fromDataUrl = decodeBase64AudioBytes(`data:audio/wav;base64,\n${raw} \r\n`);
  assert.ok(fromDataUrl);
  assert.equal(Buffer.from(fromDataUrl).toString("utf8"), "RIFFtestWAVE");

  assert.equal(decodeBase64AudioBytes("!!!invalid-base64!!!"), null);
  assert.equal(decodeBase64AudioBytes(""), null);
});

test("normalizeCuePlaybackTiming guards NaN/negative timings and clamps fitToCue playback rate", () => {
  const nanCue = normalizeCuePlaybackTiming({
    startSec: Number.NaN,
    endSec: 2,
    audioDurationSec: 1.5,
    totalDurationSec: 10,
  });
  assert.deepEqual(nanCue, { playStart: 0, playEnd: 1.5, rate: 1, playedDur: 1.5 });

  const fastFit = normalizeCuePlaybackTiming({
    startSec: 2,
    endSec: 3,
    audioDurationSec: 2.0,
    totalDurationSec: 10,
    fitToCue: true,
  });
  assert.ok(fastFit);
  assert.equal(fastFit.rate, 1.42);
  assert.ok(fastFit.playEnd < 10);

  const pastEnd = normalizeCuePlaybackTiming({
    startSec: 12,
    endSec: 14,
    audioDurationSec: 1.5,
    totalDurationSec: 10,
  });
  assert.equal(pastEnd, null);
});

test("mergeDuckingIntervals merges close intervals to prevent audio ramp overlap clicks", () => {
  const merged = mergeDuckingIntervals(
    [
      { startSec: 1.0, endSec: 2.0 },
      { startSec: 2.2, endSec: 3.0 },
      { startSec: 5.0, endSec: 6.0 },
    ],
    0.22
  );
  assert.deepEqual(merged, [
    { startSec: 1.0, endSec: 3.0 },
    { startSec: 5.0, endSec: 6.0 },
  ]);
});

test("wrapSubtitleLines wraps continuous Khmer and CJK text without ASCII spaces", () => {
  const khmer = "សួស្តីបងប្អូនទាំងអស់គ្នាថ្ងៃនេះយើងមកមើលរឿងភាគថ្មីដែលសប្បាយខ្លាំងណាស់";
  const lines = wrapSubtitleLines(khmer, 14, (s) => Array.from(s).length, 4);
  assert.ok(lines.length >= 2, `Expected Khmer line to wrap, got: ${JSON.stringify(lines)}`);
  assert.ok(lines.every((ln) => Array.from(ln).length <= 14));

  const chinese = "今天天气真好我们一起去看看这部精彩的电视剧吧";
  const zhLines = wrapSubtitleLines(chinese, 10, (s) => Array.from(s).length, 4);
  assert.ok(zhLines.length >= 2, `Expected Chinese line to wrap, got: ${JSON.stringify(zhLines)}`);
});

test("extractMatrixRotationDeg handles signed and unsigned 16.16 fixed-point matrices", () => {
  assert.equal(extractMatrixRotationDeg([65536, 0, 0, 0, 65536]), 0);
  assert.equal(extractMatrixRotationDeg([0, 65536, 0, -65536, 0]), 90);
  assert.equal(extractMatrixRotationDeg([-65536, 0, 0, 0, -65536]), 180);
  assert.equal(extractMatrixRotationDeg([0, -65536, 0, 65536, 0]), 270);
  // Unsigned 32-bit representation of -65536
  assert.equal(extractMatrixRotationDeg([0, 0xffff0000, 0, 65536, 0]), 270);
});

test("toExactArrayBuffer avoids unnecessary copies for exact views and slices subarrays", () => {
  const exact = new Uint8Array([1, 2, 3, 4]);
  assert.equal(toExactArrayBuffer(exact), exact.buffer);

  const big = new Uint8Array([10, 20, 30, 40, 50]);
  const sub = big.subarray(1, 4);
  const sliced = toExactArrayBuffer(sub);
  assert.deepEqual(Array.from(new Uint8Array(sliced)), [20, 30, 40]);
});

test("tagAudioEncoderError guarantees native DOMExceptions are classified as AudioEncoder errors", () => {
  const tagged = tagAudioEncoderError(new Error("Encoding error."));
  assert.equal(isAudioEncoderError(tagged), true);
  assert.match(tagged.message, /AudioEncoder: Encoding error\./);
  assert.equal(isAudioEncoderError(new Error("VideoEncoder error")), false);
});
