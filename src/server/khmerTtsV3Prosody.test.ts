import assert from "node:assert/strict";
import test from "node:test";
import {
  buildKhmerV3ChunkProsodyFilter,
  buildKhmerV3MasteringFilterChain,
  computeKhmerV3ChunkProsody,
  splitKhmerPhrasesWithContours,
} from "./khmerTtsV3Prosody.ts";

test("splits Khmer dialogue into clean phrases while preserving ending marks", () => {
  const segs = splitKhmerPhrasesWithContours(
    "យប់ជ្រៅដល់ម្ល៉ឹងហើយ, ហេតុអ្វីលោកមេទ័ពនៅឈរតែម្នាក់ឯង? ខ្ញុំបារម្ភណាស់។"
  );
  assert.equal(segs.length, 3);
  assert.equal(segs[0].endPunctuation, ",");
  assert.equal(segs[1].endPunctuation, "?");
  assert.equal(segs[2].endPunctuation, "។");
});

test("lifts pitch on questions and softens/lowers pitch on sad or falling endings", () => {
  const question = computeKhmerV3ChunkProsody({
    text: "លោកទៅណាមែនទេ?",
    emotion: "natural",
    endPunctuation: "?",
    chunkIndex: 0,
    totalChunks: 2,
  });
  const statement = computeKhmerV3ChunkProsody({
    text: "ខ្ញុំទៅផ្ទះហើយ។",
    emotion: "natural",
    endPunctuation: "។",
    chunkIndex: 1,
    totalChunks: 2,
  });
  const sad = computeKhmerV3ChunkProsody({
    text: "កុំភ័យណា…",
    emotion: "sad_tearful",
    endPunctuation: "…",
    chunkIndex: 0,
    totalChunks: 1,
  });
  const happy = computeKhmerV3ChunkProsody({
    text: "អស្ចារ្យណាស់!",
    emotion: "happy_laugh",
    endPunctuation: "!",
    chunkIndex: 0,
    totalChunks: 1,
  });

  assert.ok(question.pitchSemitones > statement.pitchSemitones);
  assert.ok(happy.pitchSemitones > sad.pitchSemitones);
  assert.ok(happy.tempo > sad.tempo);
  assert.ok(sad.pauseAfterMs >= 260);
});

test("builds a clean zero-hiss zero-echo mastering chain with smooth intonation", () => {
  const profile = computeKhmerV3ChunkProsody({
    text: "កុំបារម្ភអីណា",
    emotion: "empathetic_comfort",
    preset: "sweet",
    endPunctuation: "។",
    chunkIndex: 0,
    totalChunks: 1,
  });
  const chunkAf = buildKhmerV3ChunkProsodyFilter(profile);
  const masterAf = buildKhmerV3MasteringFilterChain(profile);

  assert.match(chunkAf, /transients=smooth$/);
  assert.match(masterAf, /lowpass=f=10800/);
  assert.match(masterAf, /equalizer=f=230/);
  assert.doesNotMatch(masterAf, /treble=/);
  assert.doesNotMatch(masterAf, /aecho=/);
  assert.match(masterAf, /alimiter=/);
});
