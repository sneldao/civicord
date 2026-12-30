import { test } from "node:test";
import assert from "node:assert/strict";
import { boardAreas, boardTemplate, TILE_ORDER, type TileVis } from "./uk-board.ts";

const AREA_OF = { seat: "s", audit: "a", parties: "p", find: "f" } as const;

function allCombos(): TileVis[] {
  const out: TileVis[] = [];
  for (let i = 0; i < 16; i++) {
    out.push({
      seat: !!(i & 1),
      audit: !!(i & 2),
      parties: !!(i & 4),
      find: !!(i & 8),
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

test("default layout: seat+audit pair on top, then parties, then find", () => {
  assert.deepEqual(boardAreas({ seat: true, audit: true, parties: true, find: true }), [
    "m m s a",
    "m m p p",
    "m m f f",
  ]);
});

test("all right tiles hidden: map spans the whole board", () => {
  assert.deepEqual(boardAreas({ seat: false, audit: false, parties: false, find: false }), [
    "m m m m",
    "m m m m",
    "m m m m",
  ]);
});

test("single visible tile fills the right half", () => {
  assert.deepEqual(boardAreas({ seat: true, audit: false, parties: false, find: false }), [
    "m m s s",
    "m m s s",
    "m m s s",
  ]);
  assert.deepEqual(boardAreas({ seat: false, audit: false, parties: true, find: false }), [
    "m m p p",
    "m m p p",
    "m m p p",
  ]);
});

test("boardTemplate emits a quoted CSS value", () => {
  const t = boardTemplate({ seat: true, audit: false, parties: true, find: true });
  assert.equal(t, '"m m s s" "m m p p" "m m f f"');
});
