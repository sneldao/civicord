import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  isReadableWalkback,
  pickLeadWalkback,
  reviewedExhibit,
  scopeExplanation,
  verifiedExhibit,
} from "./walkback.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const claims = JSON.parse(readFileSync(path.join(here, "../data/claim_diffs.json"), "utf8"));
const people = JSON.parse(readFileSync(path.join(here, "../data/candidates.json"), "utf8"));

test("the reviewed exhibit verifies against the committed snapshots", () => {
  const exhibit = verifiedExhibit(claims, people);
  assert.ok(exhibit);
  assert.equal(exhibit, reviewedExhibit);
  assert.equal(exhibit.personId, "41763");
  assert.equal(exhibit.name, "Georgia Gould");
  assert.equal(exhibit.party, "Labour Party");
  assert.equal(exhibit.seat, "Queen's Park and Maida Vale");
  assert.equal(exhibit.checkedAt, "2026-09-21");
  assert.equal(scopeExplanation(exhibit.scopeNote).includes("homepage"), true);
});

// Clone only the reviewed row and the matching person so each mutation test
// stays small and reads as a diff on the real snapshot.
const e = reviewedExhibit;
const gouldPerson = people.find((x: any) =>
  x.websites?.some((w: { url: string }) => w.url === e.url),
);

const mutated = (fn: (diffs: any, person: any, roster: any[]) => void) => {
  const diffs = { byPerson: { [e.personId]: structuredClone(claims.byPerson[e.personId]) } };
  const person = structuredClone(gouldPerson);
  const roster = [person];
  fn(diffs, person, roster);
  return verifiedExhibit(diffs, roster);
};

test("any drift in the stored diff row rejects the exhibit", () => {
  const row = (d: any) => d.byPerson[e.personId];
  assert.equal(mutated((d) => { row(d).checked_at = "2026-09-22"; }), null);
  assert.equal(mutated((d) => { row(d).url = "https://example.org"; }), null);
  assert.equal(mutated((d) => { row(d).name = "Someone Else"; }), null);
  assert.equal(mutated((d) => { row(d).scope_note = "homepage vs homepage"; }), null);
  assert.equal(
    mutated((d) => { row(d).deleted = row(d).deleted.filter((q: any) => q.text !== e.text); }),
    null,
  );
  assert.equal(
    mutated((d) => { row(d).added = row(d).added.filter((q: any) => q.text !== e.afterText); }),
    null,
  );
});

test("any drift in the roster rejects the exhibit", () => {
  assert.equal(mutated((_, p) => { p.name = "Renamed"; }), null);
  assert.equal(mutated((_, p) => { p.id = "1"; }), null);
  assert.equal(mutated((_, p) => { p.websites[0].url = "https://other.example"; }), null);
  assert.equal(mutated((_, p) => { p.websites[0].posts.push("Another Seat"); }), null);
  assert.equal(mutated((_, p) => { p.websites[0].parties.push("Another Party"); }), null);
  assert.equal(mutated((_, p) => { p.websites[0].elections.push("parl.2019-12-12"); }), null);
});

test("a second record sharing the source URL rejects the exhibit", () => {
  assert.equal(
    mutated((_, _p, roster) => {
      roster.push({
        id: "999999",
        name: "URL Sharer",
        websites: [{ url: e.url, elections: [e.election], posts: [e.seat], parties: [e.party] }],
      });
    }),
    null,
  );
});

test("no matching diff row means no exhibit", () => {
  assert.equal(verifiedExhibit({ byPerson: {} }, people), null);
  assert.equal(verifiedExhibit({}, people), null);
});

test("discovery picker quotes stored text and never infers ambiguous metadata", () => {
  assert.equal(
    isReadableWalkback(
      "As your MP I will champion council housing as I have always done, and put the community at its heart.",
    ),
    true,
  );
  const claims = {
    byPerson: {
      "20": {
        name: "Later",
        url: "https://later.example",
        checked_at: "2026-09-21",
        scope_note: "april site-wide vs recrawl homepage",
        deleted: [
          {
            text: "If elected I will fund the local clinic, keep the library open, and publish a surgery diary every month.",
            topics: ["nhs"],
          },
        ],
      },
      "3": {
        name: "Earlier",
        url: "https://earlier.example",
        checked_at: "2026-09-21",
        scope_note: "april site-wide vs recrawl homepage",
        deleted: [
          {
            text: "As your MP I will keep the weekly surgery, answer casework in public, and report the constituency grants.",
            topics: ["democracy"],
          },
        ],
      },
    },
  };
  const people = [
    { id: "20", websites: [{ parties: ["Labour Party"], posts: ["Later Seat"] }] },
    { id: "3", websites: [{ parties: ["Green Party", "Independent"], posts: ["Earlier Seat", "Other Seat"] }] },
  ];
  const lead = pickLeadWalkback(claims, people);
  assert.equal(lead?.personId, "3");
  assert.equal(lead?.party, "");
  assert.equal(lead?.seat, "");
  assert.equal(lead?.text.includes("weekly surgery"), true);
});
