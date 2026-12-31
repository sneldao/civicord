import { test } from "node:test";
import assert from "node:assert/strict";
import { candidateFeedItems, rssFeed, seatFeedItems } from "./feeds.ts";

const person = {
  id: "123",
  name: "Amina Example",
  websites: [{ url: "https://amina.example/", posts: ["Exampleshire East"], audit: { statusClass: "live" } }],
};
const claims = {
  "123": {
    name: "Amina Example",
    url: "https://amina.example/",
    checked_at: "2026-09-08",
    deleted_count: 1,
    deleted: [{ text: "I will protect the local hospital and keep it open for everyone.", topics: ["health"] }],
    added: [],
  },
};

test("RSS feed escapes XML and links the self feed", () => {
  const xml = rssFeed({
    title: "Civicord <test>",
    link: "/journalists",
    feedUrl: "/feeds/changes.xml",
    description: "No account & no live monitor",
    items: [{ id: "x<&", title: "A <lead>", link: "/candidates/123", date: "2026-09-08", description: "Evidence & caveats" }],
  });
  assert.match(xml, /<title>Civicord &lt;test&gt;<\/title>/);
  assert.match(xml, /application\/rss\+xml/);
  assert.match(xml, /Evidence &amp; caveats/);
  assert.doesNotMatch(xml, /A <lead>/);
});

test("candidate feed includes exact wording evidence", () => {
  const items = candidateFeedItems(person, claims["123"], null);
  assert.equal(items.length, 1);
  assert.match(items[0].description, /I will protect the local hospital/);
  assert.match(items[0].description, /not proof it was removed/);
});

test("seat feed filters people to the named seat", () => {
  const other = { ...person, id: "999", name: "Other Person", websites: [{ ...person.websites[0], posts: ["Elsewhere"] }] };
  const rows = [{ key: "x", personId: "999", name: "Other Person", transition: "live -> http_error", checkedAt: "2026-12-15", score: 10, url: "https://x.example", priorStatus: "live", currentStatus: "http_error" }];
  const items = seatFeedItems("exampleshire-east", "Exampleshire East", [person, other], claims, rows);
  assert.equal(items.length, 1);
  assert.match(items[0].title, /Amina Example/);
});
