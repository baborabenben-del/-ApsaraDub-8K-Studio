import assert from "node:assert/strict";
import test from "node:test";
import {
  formatMmsV3TargetLabel,
  isLocalOnnxDubEngine,
  MMS_V3_COMBO_ENGINE_ID,
  resolveMmsV3TargetEngine,
} from "./mmsV3Combo.ts";

test("routes explicit female and male genders to the matching local Khmer TTS engine", () => {
  assert.equal(resolveMmsV3TargetEngine("female"), "khmer-tts-v3");
  assert.equal(resolveMmsV3TargetEngine("f"), "khmer-tts-v3");
  assert.equal(resolveMmsV3TargetEngine("ស្រី"), "khmer-tts-v3");
  assert.equal(resolveMmsV3TargetEngine("male"), "mms-tts-khm");
  assert.equal(resolveMmsV3TargetEngine("m"), "mms-tts-khm");
  assert.equal(resolveMmsV3TargetEngine("ប្រុស"), "mms-tts-khm");
});

test("falls back to Khmer speakerName hints when gender is omitted or ambiguous", () => {
  assert.equal(resolveMmsV3TargetEngine("", "តួស្រី ១"), "khmer-tts-v3");
  assert.equal(resolveMmsV3TargetEngine("", "ព្រះនាង លីនហ្វាង"), "khmer-tts-v3");
  assert.equal(resolveMmsV3TargetEngine("", "តួប្រុស ១"), "mms-tts-khm");
  assert.equal(resolveMmsV3TargetEngine("", "មេទ័ព ចាងវៃ"), "mms-tts-khm");
  assert.equal(resolveMmsV3TargetEngine(undefined, "តួអង្គ"), "khmer-tts-v3");
});

test("recognizes all local ONNX dub engines including the combined mode", () => {
  assert.equal(isLocalOnnxDubEngine("mms-tts-khm"), true);
  assert.equal(isLocalOnnxDubEngine("khmer-tts-v3"), true);
  assert.equal(isLocalOnnxDubEngine(MMS_V3_COMBO_ENGINE_ID), true);
  assert.equal(isLocalOnnxDubEngine("edge"), false);
  assert.equal(isLocalOnnxDubEngine("auto"), false);
  assert.equal(formatMmsV3TargetLabel("mms-tts-khm"), "MMS-TTS ខ្មែរ (ប្រុស)");
  assert.equal(formatMmsV3TargetLabel("khmer-tts-v3"), "Khmer TTS v3 (ស្រី)");
});
