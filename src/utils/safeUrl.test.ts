import test from "node:test";
import assert from "node:assert/strict";
import { toSafeHttpUrl } from "./safeUrl.ts";

test("toSafeHttpUrl allows valid http/https URLs", () => {
  assert.equal(toSafeHttpUrl("https://example.com/video"), "https://example.com/video");
  assert.equal(toSafeHttpUrl("http://example.com/a?b=1"), "http://example.com/a?b=1");
});

test("toSafeHttpUrl rejects dangerous schemes and control characters", () => {
  assert.equal(toSafeHttpUrl("javascript:alert(1)"), null);
  assert.equal(toSafeHttpUrl("data:text/html,<script>alert(1)</script>"), null);
  assert.equal(toSafeHttpUrl("vbscript:msgbox(1)"), null);
  assert.equal(toSafeHttpUrl("https://example.com/\nheader"), null);
  assert.equal(toSafeHttpUrl(""), null);
});

test("toSafeHttpUrl supports optional relative /api/ paths only", () => {
  assert.equal(toSafeHttpUrl("/api/health"), null);
  assert.equal(toSafeHttpUrl("/api/health", { allowRelativeApi: true }), "/api/health");
  assert.equal(toSafeHttpUrl("//evil.com/api/x", { allowRelativeApi: true }), null);
});
