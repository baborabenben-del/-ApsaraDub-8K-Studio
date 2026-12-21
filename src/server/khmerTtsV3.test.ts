import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  cleanTextForKhmerTtsV3,
  concatFloat32V3WithPause,
  encodeFloat32V3ToMono16Wav,
  splitKhmerForV3,
  tokenizeForKhmerTtsV3,
  type KhmerTtsV3Meta,
} from "./khmerTtsV3.ts";

const SAMPLE_META: KhmerTtsV3Meta = {
  vocab: ["_", "~", "^", "@", " ", "ក", "ស", "ួ", "្", "ដ", "ី", "។", "A", "1"],
  add_blank: true,
  blank: "@",
  sample_rate: 22050,
};

describe("khmerTtsV3 text cleaning and tokenization", () => {
  it("strips vocal markup tags and invisible characters while preserving Khmer punctuation and Latin", () => {
    const out = cleanTextForKhmerTtsV3("<breath>សួស្ដី\u200B [pause] A1។");
    assert.equal(out, "សួស្ដី A1។");
  });

  it("interleaves blank token @ cleanly around each mapped grapheme", () => {
    const ids = tokenizeForKhmerTtsV3("សួស្ដី!", SAMPLE_META);
    // blank=3, ស=6, ួ=7, ស=6, ្=8, ដ=9, ី=10 (! is not in SAMPLE_META so skipped)
    assert.deepEqual(ids, [3, 6, 3, 7, 3, 6, 3, 8, 3, 9, 3, 10, 3]);
  });

  it("returns empty array when no speakable vocabulary token exists", () => {
    assert.deepEqual(tokenizeForKhmerTtsV3("???", SAMPLE_META), []);
  });
});

describe("khmerTtsV3 chunk splitting", () => {
  it("splits along Khmer sentence punctuation while keeping punctuation intact", () => {
    const chunks = splitKhmerForV3("សួស្ដី។\nតើអ្នកសុខសប្បាយជាទេ?");
    assert.deepEqual(chunks, ["សួស្ដី។", "តើអ្នកសុខសប្បាយជាទេ?"]);
  });

  it("splits long spaceless Khmer text without ending a chunk on coeng ្", () => {
    const long = "សួស្តីបងប្អូនទាំងអស់គ្នាថ្ងៃនេះខ្ញុំសូមបង្ហាញរឿងភាគចិនបកប្រែខ្មែរ".repeat(4);
    const chunks = splitKhmerForV3(long, 60);
    assert.ok(chunks.length >= 2);
    for (const c of chunks) {
      assert.ok(c.length > 0);
      assert.notEqual(c[c.length - 1], "្");
    }
  });
});

describe("khmerTtsV3 WAV helpers", () => {
  it("joins waveform chunks with silence pause and encodes valid 22050Hz mono PCM16 WAV", () => {
    const a = new Float32Array(2205).fill(0.3);
    const b = new Float32Array(2205).fill(-0.3);
    const joined = concatFloat32V3WithPause([a, b], 22050, 100);
    assert.equal(joined.length, 2205 + 2205 + 2205);
    assert.equal(joined[3300], 0);

    const wav = encodeFloat32V3ToMono16Wav(joined, 22050);
    assert.equal(wav.subarray(0, 4).toString("ascii"), "RIFF");
    assert.equal(wav.subarray(8, 12).toString("ascii"), "WAVE");
    assert.equal(wav.readUInt16LE(22), 1);
    assert.equal(wav.readUInt32LE(24), 22050);
    assert.equal(wav.readUInt16LE(34), 16);
    assert.equal(wav.length, 44 + joined.length * 2);
  });
});
