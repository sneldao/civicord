import { test } from "node:test";
import assert from "node:assert/strict";
import { buildEvidencePackMarkdown, sourceDigest } from "./evidence-pack.ts";

const person = {
  id: "123",
  name: "Amina Example",
  websites: [
    {
      url: "https://amina.example/",
      parties: ["Example Party"],
      elections: ["UK Parliament 2024"],
      posts: ["Exampleshire East"],
      audit: {
        statusClass: "live",
        statusCode: "200",
        redirected: false,
        finalUrl: "https://amina.example/",
        nameFound: true,
      },
    },
  ],
  pages: [{ key: "pages/home.md", chars: 1234, snippet: "Amina pledges to protect the local hospital." }],
};

const claimDiff = {
  url: "https://amina.example/",
  checked_at: "2026-09-08",
  scope_note: "april site-wide vs recrawl homepage",
  deleted: [{ text: "I will protect the local hospital.", topics: ["health"] }],
  added: [{ text: "Sign up for campaign updates.", topics: [] }],
};

test("evidence pack carries exact before/after wording and caveats", () => {
  const pack = buildEvidencePackMarkdown({ person, claimDiff });
  assert.match(pack, /# Civicord evidence pack — Amina Example/);
  assert.match(pack, /> I will protect the local hospital\./);
  assert.match(pack, /After \(8 September 2026 homepage fetch\): not found/);
  assert.match(pack, /A missing sentence is evidence for review, not proof it was removed/);
  assert.match(pack, /exact edit time is unknown/);
  assert.match(pack, /Record: https:\/\/civicord\.pages\.dev\/candidates\/123/);
});

test("evidence pack distinguishes missing comparison evidence", () => {
  const pack = buildEvidencePackMarkdown({ person });
  assert.match(pack, /No sentence-level before\/after comparison is published/);
  assert.match(pack, /absence of comparison evidence, not proof/);
});

test("source digest is stable across object key order", () => {
  assert.equal(sourceDigest({ b: 2, a: [1, true] }), sourceDigest({ a: [1, true], b: 2 }));
  assert.match(sourceDigest(null), /^sha256:[a-f0-9]{64}$/);
});
