import test from "node:test";
import assert from "node:assert/strict";
import {
  exportCuesToSrt,
  formatSrtTimestamp,
  formatTimecode,
  parseSrtOrVtt,
  parseSrtTimestamp,
} from "./audioMedia.ts";
import type { DramaCue } from "../types/drama.ts";

test("formatSrtTimestamp rolls milliseconds over cleanly to seconds/minutes", () => {
  assert.equal(formatSrtTimestamp(0), "00:00:00,000");
  assert.equal(formatSrtTimestamp(59.9999), "00:01:00,000");
  assert.equal(formatSrtTimestamp(3661.25), "01:01:01,250");
  assert.equal(formatSrtTimestamp(NaN), "00:00:00,000");
});

test("formatTimecode clamps negative and invalid numbers", () => {
  assert.equal(formatTimecode(-5), "00:00.00");
  assert.equal(formatTimecode(65.5), "01:05.50");
});

test("parseSrtTimestamp guards malformed inputs against NaN", () => {
  assert.equal(parseSrtTimestamp("00:01:02,500"), 62.5);
  assert.equal(parseSrtTimestamp("02:10.25"), 130.25);
  assert.equal(parseSrtTimestamp("bad:input"), 0);
  assert.equal(parseSrtTimestamp("abc"), 0);
});

test("parseSrtOrVtt parses BOM-prefixed SRT and strips HTML tags", () => {
  const sample = "\uFEFF1\r\n00:00:01,000 --> 00:00:03,500\r\n<i>សួស្តី</i>\r\n\r\n2\r\n00:00:04,000 -->\r\nbroken\r\n";
  const parsed = parseSrtOrVtt(sample);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].startSec, 1);
  assert.equal(parsed[0].endSec, 3.5);
  assert.equal(parsed[0].text, "សួស្តី");
});

test("exportCuesToSrt sorts cues and formats bilingual blocks", () => {
  const cues: DramaCue[] = [
    {
      id: "2",
      startSec: 4,
      endSec: 6,
      speakerId: "S1",
      speakerName: "A",
      chineseText: "再见",
      khmerText: "លាហើយ",
      voiceId: "km-KH-PisethNeural",
      emotion: "natural",
      breathLevel: "natural",
      preset: "storyteller",
      fitToCue: true,
    },
    {
      id: "1",
      startSec: 1,
      endSec: 3,
      speakerId: "S1",
      speakerName: "A",
      chineseText: "你好",
      khmerText: "សួស្តី",
      voiceId: "km-KH-PisethNeural",
      emotion: "natural",
      breathLevel: "natural",
      preset: "storyteller",
      fitToCue: true,
    },
  ];
  const srt = exportCuesToSrt(cues, "bilingual");
  assert.ok(srt.startsWith("1\n00:00:01,000 --> 00:00:03,000\nសួស្តី\n你好"));
});
