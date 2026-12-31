import { test } from "node:test";
import assert from "node:assert/strict";
import { filterByQuery, fuzzyMatch, searchDestination, searchOptions, type SearchIndex } from "./search.ts";

const row = (name: string, haystack = "") => ({ name, haystack });
const get = (r: { name: string; haystack: string }) => ({
  name: r.name,
  haystack: r.haystack.toLowerCase(),
});

const ledger = [
  row("Adam Smith", "adam smith green party leeds x.uk"),
  row("Nigel Farage", "nigel farage reform uk clacton nigel.uk"),
  row("Margaret Frame", "margaret frame labour hull mframe.uk"),
  row("Fred Garner", "fred garner independent dover fgarner.uk"),
];

test("substring match narrows to real hits, not letters-in-order", () => {
  const out = filterByQuery(ledger, get, "farage");
  assert.deepEqual(out.rows.map((r) => r.name), ["Nigel Farage"]);
  assert.equal(out.fallback, false);
});

test("name hits rank before haystack-only hits", () => {
  const rows = [
    row("Zed Adams", "zed adams supports farage in clacton z.uk"),
    row("Nigel Farage", "nigel farage reform uk nigel.uk"),
  ];
  const out = filterByQuery(rows, get, "farage");
  assert.equal(out.rows[0].name, "Nigel Farage");
});

test("fuzzy fallback runs against candidate names only", () => {
  // "fae" is not a substring of any field; letters-in-order over names only.
  const out = filterByQuery(ledger, get, "fae");
  assert.equal(out.fallback, true);
  assert.ok(out.rows.length >= 1);
  assert.ok(out.rows.every((r) => fuzzyMatch(r.name.toLowerCase(), "fae")));

  // "frame" matches "Margaret Frame" literally — no fallback.
  const exact = filterByQuery(ledger, get, "frame");
  assert.equal(exact.fallback, false);
  assert.deepEqual(exact.rows.map((r) => r.name), ["Margaret Frame"]);
});

test("letters in a haystack but not any name do not flood results", () => {
  // "clacton" subsequence is possible across haystacks; a query whose letters
  // appear in no name returns zero rows rather than every row.
  const rows = [
    row("Bob Pond", "bob pond labour pondsville pond.uk"),
    row("Sue Lake", "sue lake green lakeside lake.uk"),
  ];
  const out = filterByQuery(rows, get, "xyz");
  assert.equal(out.fallback, false);
  assert.equal(out.rows.length, 0);
});

test("empty and whitespace needles pass rows through", () => {
  assert.equal(filterByQuery(ledger, get, "").rows.length, ledger.length);
  assert.equal(filterByQuery(ledger, get, "   ").rows.length, ledger.length);
});

test("needle case is ignored", () => {
  const out = filterByQuery(ledger, get, "FARAGE");
  assert.deepEqual(out.rows.map((r) => r.name), ["Nigel Farage"]);
});



const index: SearchIndex = {
  seats: [
    ["leeds-central-and-headingley", "Leeds Central and Headingley", "Yorkshire", 40, 9, 4],
    ["clacton", "Clacton", "East of England", 50, 10, 5],
  ],
  people: [
    ["9", "Adam Smith", 0, "leeds-central-and-headingley"],
    ["3454", "Adam Smith", 1, "clacton"],
    ["117587", "Aadil Shaikh", 2, null],
  ],
  parties: ["Green Party", "Labour Party", "Independent"],
};

test("searchDestination: blank opens the ledger, exact seat opens the seat", () => {
  assert.equal(searchDestination("", index.seats), "/browse");
  assert.equal(searchDestination("   ", index.seats), "/browse");
  assert.equal(
    searchDestination("leeds CENTRAL and headingley", index.seats),
    "/constituencies/leeds-central-and-headingley",
  );
  assert.equal(searchDestination("Clacton", index.seats), "/constituencies/clacton");
});

test("searchDestination: partial names and free text filter the ledger", () => {
  assert.equal(searchDestination("Leeds Central", index.seats), "/browse?q=Leeds%20Central");
  assert.equal(searchDestination("O'Brien & co", index.seats), "/browse?q=O'Brien%20%26%20co");
});

test("searchOptions: same-name candidates keep distinct ids", () => {
  const out = searchOptions(index, "adam smith");
  const ids = out.map((o) => o.href);
  assert.deepEqual(ids, ["/candidates/9", "/candidates/3454"]);
  assert.equal(out[0].kind, "Candidate · Green Party · Leeds Central and Headingley");
});

test("searchOptions: empty and no-match queries give no suggestions", () => {
  assert.deepEqual(searchOptions(index, ""), []);
  assert.deepEqual(searchOptions(index, "x"), []);
  assert.deepEqual(searchOptions(index, "zzz"), []);
});
