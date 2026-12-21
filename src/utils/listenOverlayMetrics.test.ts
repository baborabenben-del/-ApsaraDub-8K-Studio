import assert from "node:assert/strict";
import test from "node:test";
import {
  computeListenCircleGeometry,
  computeListenDisplayPercent,
} from "./listenOverlayMetrics.ts";

test("computeListenDisplayPercent computes accurate chunk percentage for file mode", () => {
  assert.equal(
    computeListenDisplayPercent({ mode: "file", completedChunks: 0, totalChunks: 5 }),
    0
  );
  assert.equal(
    computeListenDisplayPercent({ mode: "file", completedChunks: 2, totalChunks: 5 }),
    40
  );
  assert.equal(
    computeListenDisplayPercent({ mode: "file", completedChunks: 5, totalChunks: 5 }),
    100
  );
  assert.equal(
    computeListenDisplayPercent({ mode: "file", completedChunks: 9, totalChunks: 5 }),
    100
  );
  assert.equal(
    computeListenDisplayPercent({ mode: "file", completedChunks: -2, totalChunks: 5 }),
    0
  );
});

test("computeListenDisplayPercent uses real-time mic level in live mode when no chunk total exists", () => {
  assert.equal(computeListenDisplayPercent({ mode: "live", liveLevel: 0 }), 0);
  assert.equal(computeListenDisplayPercent({ mode: "live", liveLevel: 0.47 }), 47);
  assert.equal(computeListenDisplayPercent({ mode: "live", liveLevel: 1.4 }), 100);
  assert.equal(computeListenDisplayPercent({ mode: "live", liveLevel: -0.2 }), 0);
  assert.equal(
    computeListenDisplayPercent({
      mode: "live",
      completedChunks: 3,
      totalChunks: 4,
      liveLevel: 0.1,
    }),
    75
  );
});

test("computeListenCircleGeometry fits doll mascot and large percentage inside the circle across viewports", () => {
  const viewports: Array<[number, number]> = [
    [320, 220],
    [390, 690],
    [720, 405],
    [960, 540],
    [1440, 810],
  ];

  for (const [w, h] of viewports) {
    const g = computeListenCircleGeometry(w, h);
    assert.ok(g.ringR >= 66 && g.ringR <= 156, `ringR out of bounds for ${w}x${h}: ${g.ringR}`);
    assert.ok(g.innerDiscR < g.ringR, `innerDiscR must be inside ringR for ${w}x${h}`);
    assert.ok(g.outerHaloR > g.ringR, `outerHaloR must wrap ringR for ${w}x${h}`);
    assert.equal(g.cx, w * 0.5);
    assert.ok(g.cy - g.ringR >= 44, `top of circle must clear top bar for ${w}x${h}`);
    const verticalStack = g.dollSizePx + g.pctFontPx;
    assert.ok(
      verticalStack < g.innerDiscR * 1.95,
      `doll (${g.dollSizePx}) + pct (${g.pctFontPx}) must fit inside inner disc diameter (${g.innerDiscR * 2}) for ${w}x${h}`
    );
  }
});
