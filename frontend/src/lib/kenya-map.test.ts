import { test } from "node:test";
import assert from "node:assert/strict";
import { dotsFor, spiralPoint, countyRadius, easeInOut, DOT, type County } from "./kenya-map.ts";

const county = (over: Partial<County> = {}): County => ({
  code: 1, name: "Test", slug: "test",
  registered2022: 1_000_000, voted2022: 400_000, didNotVote2022: 600_000,
  registered2026: 1_100_000, young2026: 440_000, new2026: 100_000,
  internet2019: 40, path: "", cx: 0, cy: 0, px: 100, py: 100, r: 40,
  ...over,
});

test("dotsFor: one dot per ~5,000, red clamped to n", () => {
  const d = dotsFor(county(), "l2022");
  assert.equal(d.n, Math.round(1_000_000 / DOT)); // 200
  assert.equal(d.red, Math.round(600_000 / DOT)); // 120
});

test("dotsFor: lenses pick the right fields", () => {
  assert.equal(dotsFor(county(), "today").n, 220);
  assert.equal(dotsFor(county(), "today").red, Math.round(100_000 / DOT));
  assert.equal(dotsFor(county(), "young").red, Math.round(440_000 / DOT));
  assert.equal(dotsFor(county(), "new").red, Math.round(100_000 / DOT));
});

test("dotsFor: red can never exceed n", () => {
  const c = county({ registered2022: 10_000, didNotVote2022: 10_000 });
  assert.equal(dotsFor(c, "l2022").red, dotsFor(c, "l2022").n);
});

test("spiralPoint stays inside the county radius", () => {
  const n = 200;
  const R = 40;
  for (let i = 0; i < n; i++) {
    const p = spiralPoint(i, n, R);
    assert.ok(Math.hypot(p.x, p.y) <= R + 1e-9, `i=${i}`);
  }
  // outer indices are the highlighted ring — last point is at the edge
  const edge = spiralPoint(n - 1, n, R);
  assert.ok(Math.hypot(edge.x, edge.y) > R * 0.95);
});

test("countyRadius scales by sqrt of the dot ratio", () => {
  const c = county();
  const r26 = countyRadius(c, "today");
  const r22 = countyRadius(c, "l2022");
  assert.equal(r26, c.r);
  assert.ok(Math.abs(r22 - c.r * Math.sqrt(200 / 220)) < 1e-9);
});

test("easeInOut endpoints and midpoint", () => {
  assert.equal(easeInOut(0), 0);
  assert.equal(easeInOut(1), 1);
  assert.equal(easeInOut(0.5), 0.5);
});
