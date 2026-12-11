// Copy coverage — every fetch error code has its own sentence, and unknown
// futures stay diagnosable (named host code, never a silent generic).
import { test } from "node:test";
import assert from "node:assert/strict";
import { FETCH_ERROR_CODES, pageErrorCode } from "../bundle/errors.js";
import { PIN_FAIL_COPY, MODEL_FAIL_COPY, pinFailCopy, modelFailCopy } from "../bundle/copy.js";

test("every fetch error code has copy", () => {
  for (const code of FETCH_ERROR_CODES) {
    const s = pinFailCopy(code);
    assert.ok(typeof s === "string" && s.length > 10, code);
    assert.ok(!/undefined/.test(s), code);
  }
});

test("pin refusal copy states recovery, not a dead end", () => {
  assert.match(pinFailCopy("quota"), /account limit/i);
  assert.match(pinFailCopy("quota"), /committed snapshot/i);
  assert.match(pinFailCopy("no_text"), /JavaScript/i);
  assert.match(pinFailCopy("grant"), /approve/i);
});

test("shape mismatch names the keys it saw", () => {
  const s = pinFailCopy("shape", { keys: ["pages", "quota_consumed"] });
  assert.match(s, /pages, quota_consumed/);
  assert.match(s, /host contract/);
});

test("unknown host codes pass through diagnosably", () => {
  assert.equal(pageErrorCode("HTTP_418"), "http_418");
  assert.match(pinFailCopy("http_418"), /418/);
  assert.equal(pageErrorCode("SOME_FUTURE_CODE"), "fetch");
  assert.match(pinFailCopy("fetch", { raw: "SOME_FUTURE_CODE" }), /SOME_FUTURE_CODE/);
  assert.match(pinFailCopy("mystery-code", { raw: "MYSTERY_1" }), /MYSTERY_1/);
});

test("model refusals always offer the shortlist below", () => {
  for (const [code, s] of Object.entries(MODEL_FAIL_COPY)) {
    assert.match(s, /matching records|below/i, code);
    assert.equal(modelFailCopy(code), s);
  }
  assert.equal(modelFailCopy("anything-new"), MODEL_FAIL_COPY.model);
  assert.ok(!PIN_FAIL_COPY.fetch.includes("quota"), "generic fetch must not claim quota");
});
