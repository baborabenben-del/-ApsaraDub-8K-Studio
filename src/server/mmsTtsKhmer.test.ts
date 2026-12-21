import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  concatFloat32WithPause,
  encodeFloat32ToMono16Wav,
  normalizeKhmerForMmsTts,
  numberTokenToKhmerWords,
  splitKhmerForMmsTts,
} from "./mmsTtsKhmer.ts";

describe("mmsTtsKhmer text normalization", () => {
  it("keeps authentic Khmer script and strips invisible characters and tags", () => {
    const out = normalizeKhmerForMmsTts("<breath>សួស្តី\u200Bបងប្អូន\uFEFFទាំងអស់គ្នា។");
    assert.equal(out, "សួស្តីបងប្អូនទាំងអស់គ្នា");
  });

  it("converts Arabic and Khmer numerals to spoken Khmer words", () => {
    assert.equal(numberTokenToKhmerWords("0"), "សូន្យ");
    assert.equal(numberTokenToKhmerWords("16"), "ដប់ប្រាំមួយ");
    assert.equal(numberTokenToKhmerWords("២០២៦"), "ពីរពាន់ម្ភៃប្រាំមួយ");
    const sentence = normalizeKhmerForMmsTts("ភាគទី 12 ឆ្នាំ ២០២៦");
    assert.ok(sentence.includes("ដប់ពីរ"));
    assert.ok(sentence.includes("ពីរពាន់ម្ភៃប្រាំមួយ"));
  });

  it("expands Khmer repetition sign ៗ smoothly", () => {
    assert.equal(normalizeKhmerForMmsTts("ល្អៗ"), "ល្អ ល្អ");
  });

  it("maps rare Khmer independent vowels not present in facebook/mms-tts-khm vocab", () => {
    const out = normalizeKhmerForMmsTts("ឦ ឩ ឰ ឳ");
    assert.equal(out, "អី អ៊ូ អៃ អៅ");
  });

  it("strips punctuation outside vocab so tokenizer never produces broken tokens", () => {
    const out = normalizeKhmerForMmsTts("លោកម្ចាស់! តើទ្រង់យាងទៅណា?");
    assert.equal(out, "លោកម្ចាស់ តើទ្រង់យាងទៅណា");
  });
});

describe("mmsTtsKhmer chunk splitting", () => {
  it("splits multi-sentence Khmer text along ។, comma, and newline delimiters", () => {
    const chunks = splitKhmerForMmsTts("សួស្តី, ថ្ងៃនេះ\nតើអ្នកសុខសប្បាយជាទេ?\nខ្ញុំសុខសប្បាយ។");
    assert.deepEqual(chunks, ["សួស្តី", "ថ្ងៃនេះ", "តើអ្នកសុខសប្បាយជាទេ", "ខ្ញុំសុខសប្បាយ"]);
  });

  it("splits very long Khmer lines without breaking subscript coeng sequences", () => {
    const longLine = "សួស្តីបងប្អូនទាំងអស់គ្នាថ្ងៃនេះខ្ញុំសូមបង្ហាញរឿងភាគចិនបកប្រែខ្មែរ".repeat(4);
    const chunks = splitKhmerForMmsTts(longLine, 60);
    assert.ok(chunks.length >= 2);
    for (const chunk of chunks) {
      assert.ok(chunk.length > 0);
      assert.notEqual(chunk[chunk.length - 1], "្");
    }
  });
});

describe("mmsTtsKhmer WAV helpers", () => {
  it("joins float32 chunks with silence pause and encodes valid mono 16-bit PCM WAV", () => {
    const a = new Float32Array(1600).fill(0.25);
    const b = new Float32Array(1600).fill(-0.25);
    const joined = concatFloat32WithPause([a, b], 16000, 100);
    assert.equal(joined.length, 1600 + 1600 + 1600);
    // Pause region in the middle should be pure silence
    assert.equal(joined[2400], 0);

    const wav = encodeFloat32ToMono16Wav(joined, 16000);
    assert.equal(wav.subarray(0, 4).toString("ascii"), "RIFF");
    assert.equal(wav.subarray(8, 12).toString("ascii"), "WAVE");
    assert.equal(wav.readUInt16LE(22), 1); // mono
    assert.equal(wav.readUInt32LE(24), 16000); // sampleRate
    assert.equal(wav.readUInt16LE(34), 16); // bitsPerSample
    assert.equal(wav.length, 44 + joined.length * 2);
  });
});
