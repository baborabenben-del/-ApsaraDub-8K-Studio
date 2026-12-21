import assert from "node:assert/strict";
import test from "node:test";
import {
  buildKhmerV3ChunkProsodyFilter,
  buildKhmerV3MasteringFilterChain,
  computeKhmerV3ChunkProsody,
  splitKhmerPhrasesWithContours,
} from "./khmerTtsV3Prosody.ts";

test("splits Khmer dialogue on punctuation and preserves ending marks for intonation", () => {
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
    emotion: "natural",
    endPunctuation: "?",
    chunkIndex: 0,
    totalChunks: 2,
  });
  const statement = computeKhmerV3ChunkProsody({
    emotion: "natural",
    endPunctuation: "។",
    chunkIndex: 1,
    totalChunks: 2,
  });
  const sad = computeKhmerV3ChunkProsody({
    emotion: "sad_tearful",
    endPunctuation: "…",
    chunkIndex: 0,
    totalChunks: 1,
  });
  const happy = computeKhmerV3ChunkProsody({
    emotion: "happy_laugh",
    endPunctuation: "!",
    chunkIndex: 0,
    totalChunks: 1,
  });

  assert.ok(question.pitchSemitones > statement.pitchSemitones);
  assert.ok(happy.pitchSemitones > sad.pitchSemitones);
  assert.ok(happy.tempo > sad.tempo);
  assert.ok(sad.pauseAfterMs >= 260);
  assert.ok(question.pitchRatio > 1.0);
});

test("generates valid formant-preserving rubberband and warm mastering filter strings", () => {
  const profile = computeKhmerV3ChunkProsody({
    emotion: "empathetic_comfort",
    preset: "storyteller",
    breathLevel: "breathy",
    endPunctuation: "។",
    chunkIndex: 0,
    totalChunks: 1,
  });
  const chunkAf = buildKhmerV3ChunkProsodyFilter(profile);
  const masterAf = buildKhmerV3MasteringFilterChain(profile);

  assert.match(chunkAf, /^rubberband=tempo=.*:pitch=.*:formant=preserved$/);
  assert.match(masterAf, /equalizer=f=240/);
  assert.match(masterAf, /treble=g=/);
  assert.match(masterAf, /acompressor=/);
  assert.match(masterAf, /aecho=/);
  assert.match(masterAf, /alimiter=/);
});
