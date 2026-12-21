import test from "node:test";
import assert from "node:assert/strict";
import { copyTextSafely } from "./safeClipboard.ts";

test("copyTextSafely returns false for empty text", async () => {
  assert.equal(await copyTextSafely(""), false);
});

test("copyTextSafely uses navigator.clipboard.writeText when available", async () => {
  let written = "";
  const prevDescriptor = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {
      clipboard: {
        writeText: async (text: string) => {
          written = text;
        },
      },
    },
  });
  try {
    const ok = await copyTextSafely("https://example.com");
    assert.equal(ok, true);
    assert.equal(written, "https://example.com");
  } finally {
    if (prevDescriptor) {
      Object.defineProperty(globalThis, "navigator", prevDescriptor);
    }
  }
});

test("copyTextSafely handles rejected Clipboard API without throwing", async () => {
  const prevDescriptor = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {
      clipboard: {
        writeText: async () => {
          throw new Error("NotAllowedError");
        },
      },
    },
  });
  try {
    const ok = await copyTextSafely("fallback-test");
    assert.equal(ok, false);
  } finally {
    if (prevDescriptor) {
      Object.defineProperty(globalThis, "navigator", prevDescriptor);
    }
  }
});
