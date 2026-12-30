import { test } from "node:test";
import assert from "node:assert/strict";
import { boardAreas, boardTemplate, TILE_ORDER, type TileVis } from "./kenya-board.ts";

const AREA_OF = { county: "c", register: "r", check: "k", aspirants: "a" } as const;

function allCombos(): TileVis[] {
  const out: TileVis[] = [];
  for (let i = 0; i < 16; i++) {
    out.push({
      county: !!(i & 1),
      register: !!(i & 2),
      check: !!(i & 4),
      aspirants: !!(i & 8),
    });
  }
  return out;
}

test("every combination yields a rectangular, gapless layout", () => {
  for (const v of allCombos()) {
    const rows = boardAreas(v).map((r) => r.split(" "));
    // always fills the fixed 3-row grid
    assert.equal(rows.length, 3, JSON.stringify(v));
    // rectangular: 4 cells per row
    for (const r of rows) assert.equal(r.length, 4, JSON.stringify(v));
    // every cell filled
    for (const r of rows) for (const cell of r) assert.ok(cell !== ".", "gap cell");
    // map always spans the left half of every row
    for (const r of rows) {
      assert.equal(r[0], "m");
      assert.equal(r[1], "m");
    }
    // each visible tile appears exactly once, contiguous and rectangular
    for (const t of TILE_ORDER) {
      const name = AREA_OF[t];
      const cells: [number, number][] = [];
      rows.forEach((r, y) => r.forEach((cell, x) => { if (cell === name) cells.push([x, y]); }));
      if (!v[t]) {
        assert.equal(cells.length, 0, `${t} should be absent`);
        continue;
      }
      assert.ok(cells.length > 0, `${t} missing`);
      const xs = cells.map((c) => c[0]);
      const ys = cells.map((c) => c[1]);
      const w = Math.max(...xs) - Math.min(...xs) + 1;
      const h = Math.max(...ys) - Math.min(...ys) + 1;
      assert.equal(cells.length, w * h, `${t} not a solid rectangle`);
    }
  }
});

test("default layout: county+register pair on top, then check, then aspirants", () => {
  assert.deepEqual(boardAreas({ county: true, register: true, check: true, aspirants: true }), [
    "m m c r",
    "m m k k",
    "m m a a",
  ]);
});

test("all right tiles hidden: map spans the whole board", () => {
  assert.deepEqual(boardAreas({ county: false, register: false, check: false, aspirants: false }), [
    "m m m m",
    "m m m m",
    "m m m m",
  ]);
});

test("single visible tile fills the right half", () => {
  assert.deepEqual(boardAreas({ county: true, register: false, check: false, aspirants: false }), [
    "m m c c",
    "m m c c",
    "m m c c",
  ]);
  assert.deepEqual(boardAreas({ county: false, register: false, check: true, aspirants: false }), [
    "m m k k",
    "m m k k",
    "m m k k",
  ]);
});

test("boardTemplate emits a quoted CSS value", () => {
  const t = boardTemplate({ county: true, register: false, check: true, aspirants: false });
  assert.equal(t, '"m m c c" "m m k k" "m m k k"');
});
