import assert from "node:assert/strict";
import test from "node:test";
import {
  applyVoiceTypingPunctuation,
  resolveVoiceTypingBcp47,
  VOICE_TYPING_LANGUAGES,
} from "./googleVoiceTyping.ts";

test("applyVoiceTypingPunctuation converts spoken punctuation without dropping words", () => {
  assert.equal(
    applyVoiceTypingPunctuation("Hello world comma how are you question mark"),
    "Hello world, how are you?"
  );
  assert.equal(
    applyVoiceTypingPunctuation("សួស្តី សញ្ញាក្បៀស តើអ្នកទៅណា សញ្ញាសួរ"),
    "សួស្តី, តើអ្នកទៅណា?"
  );
  assert.equal(applyVoiceTypingPunctuation("今天很开心 句号"), "今天很开心。");
});

test("resolveVoiceTypingBcp47 and VOICE_TYPING_LANGUAGES support Khmer, Chinese, English, and auto", () => {
  assert.equal(resolveVoiceTypingBcp47("km-KH"), "km-KH");
  assert.equal(resolveVoiceTypingBcp47("zh-CN"), "zh-CN");
  assert.ok(resolveVoiceTypingBcp47("auto").length >= 2);
  const codes = VOICE_TYPING_LANGUAGES.map((l) => l.code);
  assert.ok(codes.includes("auto"));
  assert.ok(codes.includes("km-KH"));
  assert.ok(codes.includes("zh-CN"));
  assert.ok(codes.includes("en-US"));
});
