import { test } from "node:test";
import assert from "node:assert/strict";
import { serializeStewardGroups, stewardRowTuple, type StewardRowLike } from "./steward-rows.ts";

const row: StewardRowLike = {
  candidateId: "5693",
  candidateName: "Ada Example",
  party: "Labour Party",
  seat: "Leeds Central",
  url: "https://ada.example/",
  statusClass: "dns_error",
  finalUrl: "",
  changeSignal: "gone",
  followFingerprint: "fp-1",
  followSummary: "Site gone (DNS failure)",
};

test("tuple field order is the wire contract (id first, follow pair last)", () => {
  assert.deepEqual(stewardRowTuple(row), [
    "5693", "Ada Example", "Labour Party", "Leeds Central", "https://ada.example/",
    "dns_error", "", "gone", "", "", "fp-1", "Site gone (DNS failure)",
  ]);
});

test("optional fields serialize as empty strings, never undefined", () => {
  const t = stewardRowTuple({ ...row, significance: "major", note: "A sentence." });
  assert.equal(t[8], "major");
  assert.equal(t[9], "A sentence.");
  assert.ok(stewardRowTuple(row).every((v) => typeof v === "string"));
});

test("groups serialize in order with keys intact", () => {
  const out = serializeStewardGroups([
    { key: "died", rows: [row] },
    { key: "parked", rows: [] },
  ]);
  assert.deepEqual(out.groups.map((g) => g.key), ["died", "parked"]);
  assert.equal(out.groups[0].rows.length, 1);
  assert.equal(out.groups[1].rows.length, 0);
});
