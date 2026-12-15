import test from "node:test";
import assert from "node:assert/strict";
import { flattenCandidates, shardTargets, shardToJsonl, shardStats } from "./refresh-lib.mjs";

const candidates = [
  {
    id: "1",
    name: "Alice One",
    websites: [{ url: "https://shared.example/", audit: { statusClass: "live", statusCode: "200", finalUrl: "https://shared.example/", redirected: false, nameFound: true }, changeSignal: "still_attested" }],
  },
  {
    id: "2",
    name: "Bob Two",
    websites: [{ url: "https://shared.example/", audit: { statusClass: "live", statusCode: "200", finalUrl: "https://shared.example/", redirected: false, nameFound: true }, changeSignal: "still_attested" }],
  },
  {
    id: "3",
    name: "Carol Three",
    websites: [{ url: "https://other.example/path", audit: { statusClass: "dns_error" }, changeSignal: "gone" }],
  },
];

test("flattenCandidates deduplicates by URL but preserves every subject", () => {
  const rows = flattenCandidates(candidates);
  assert.equal(rows.length, 2);
  const shared = rows.find((row) => row.url === "https://shared.example/");
  assert.equal(shared.subjects.length, 2);
  assert.deepEqual(shared.subjects.map((subject) => subject.person_id), ["1", "2"]);
  assert.equal(shared.subjects[0].prior.status_class, "live");
});

test("shardTargets never splits a host across shards", () => {
  const rows = flattenCandidates(candidates);
  const shards = shardTargets(rows, 2);
  const hostOwners = new Map();
  for (const shard of shards) {
    for (const target of shard.targets) {
      assert.equal(hostOwners.has(target.host), false, `${target.host} appears in two shards`);
      hostOwners.set(target.host, shard.name);
    }
  }
  assert.deepEqual(shardStats(shards), { shards: 2, targets: 2, minTargets: 1, maxTargets: 1 });
});

test("shardToJsonl emits parseable target lines", () => {
  const [shard] = shardTargets(flattenCandidates(candidates), 1);
  const lines = shardToJsonl(shard).trim().split("\n").map((line) => JSON.parse(line));
  assert.equal(lines.length, 2);
  assert.equal(lines.every((line) => line.url && line.url_sha256 && Array.isArray(line.subjects)), true);
});
