import test from "node:test";
import assert from "node:assert/strict";
import {
  findOverlappingCueIds,
  resolveAllCueOverlaps,
  smartClampCueDrag,
  stretchCueWithoutOverlap,
} from "./cueTiming.ts";
import type { DramaCue } from "../types/drama.ts";

function makeCue(id: string, startSec: number, endSec: number, dubDurationSec?: number): DramaCue {
  return {
    id,
    startSec,
    endSec,
    speakerId: "S1",
    speakerName: "Speaker",
    chineseText: "你好",
    khmerText: "សួស្តី",
    voiceId: "km-KH-PisethNeural",
    emotion: "natural",
    breathLevel: "natural",
    preset: "storyteller",
    fitToCue: true,
    ...(dubDurationSec !== undefined ? { dubDurationSec } : {}),
  };
}

test("findOverlappingCueIds detects colliding cues", () => {
  const clean = findOverlappingCueIds([makeCue("a", 0, 2), makeCue("b", 2.5, 4)]);
  assert.equal(clean.overlapCount, 0);

  const overlap = findOverlappingCueIds([makeCue("a", 0, 3), makeCue("b", 2.2, 4)]);
  assert.ok(overlap.overlappingIds.has("a"));
  assert.ok(overlap.overlappingIds.has("b"));
  assert.equal(overlap.firstOverlapCueId, "b");
});

test("resolveAllCueOverlaps removes collisions while preserving ordering", () => {
  const res = resolveAllCueOverlaps(
    [makeCue("a", 0, 3), makeCue("b", 2.0, 4.5), makeCue("c", 4.0, 6.0)],
    10
  );
  assert.equal(findOverlappingCueIds(res.cues, 0.02).overlapCount, 0);
  assert.ok(res.adjustedCount > 0);
  assert.ok(res.cues[0].endSec < res.cues[1].startSec);
  assert.ok(res.cues[1].endSec < res.cues[2].startSec);
});

test("smartClampCueDrag prevents overlapping neighbors during drag and stretch", () => {
  const cues = [makeCue("a", 0, 2), makeCue("b", 3, 5), makeCue("c", 6, 8)];
  const right = smartClampCueDrag(cues, "b", 3, 9, "stretch-right", 12);
  assert.ok(right.endSec <= 5.95);

  const left = smartClampCueDrag(cues, "b", 0.5, 5, "stretch-left", 12);
  assert.ok(left.startSec >= 2.05);
});

test("stretchCueWithoutOverlap extends cue into dubbed duration without overlapping next cue", () => {
  const cues = [makeCue("a", 0, 1.5, 3.2), makeCue("b", 2.5, 4.0)];
  const res = stretchCueWithoutOverlap(cues, "a", 10, true);
  assert.equal(findOverlappingCueIds(res.cues, 0.02).overlapCount, 0);
  assert.ok(res.cues[0].endSec > 1.5);
});
