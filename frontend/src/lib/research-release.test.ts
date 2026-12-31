import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const data = (name: string) => path.join(here, "../data", name);
const read = (name: string) => readFileSync(data(name), "utf8");

const files: Record<string, string> = {
  candidates: "candidates.json",
  "claim-diffs": "claim_diffs.json",
  "content-diffs": "content_diffs.json",
  "evidence-refresh-20261215": "evidence-refresh-20261215.json",
  "morning-ledger": "morning-ledger.json",
  "kenya-register": "kenya-seed.json",
  "kenya-captures": "kenya-captures.json",
  "election-calendar": "election-calendar.json",
};

test("research release manifest hashes and versioned paths match exact artifact bytes", () => {
  const release = JSON.parse(read("research-release.json"));
  assert.equal(release.schema, "civicord.research-release/v0");
  assert.match(release.releaseId, /^public-evidence-\d{4}-\d{2}-\d{2}-[0-9a-f]{12}$/);
  assert.equal(release.canonicalManifestPath, `/api/research/releases/${release.releaseId}.json`);
  assert.equal(release.artifacts.length, Object.keys(files).length);
  for (const artifact of release.artifacts) {
    const file = files[artifact.id];
    assert.ok(file, `unexpected artifact ${artifact.id}`);
    const body = read(file);
    const sha256 = `sha256:${createHash("sha256").update(body).digest("hex")}`;
    assert.equal(artifact.sha256, sha256, artifact.id);
    assert.equal(artifact.bytes, Buffer.byteLength(body), artifact.id);
    assert.equal(artifact.path, `/api/research/releases/${release.releaseId}/${artifact.id}.json`, artifact.id);
    assert.equal(artifact.currentPath, `/api/research/${artifact.id}.json`, artifact.id);
    assert.ok(artifact.schema?.length > 4, artifact.id);
    assert.ok(artifact.license?.length > 10, artifact.id);
    assert.ok(artifact.coverage, artifact.id);
  }
});

test("election calendar labels uncertain windows and required capture passes", () => {
  const calendar = JSON.parse(read("election-calendar.json"));
  assert.equal(calendar.schema, "civicord.election-calendar/v0");
  assert.ok(calendar.events.length >= 2);
  for (const event of calendar.events) {
    assert.ok(event.id && event.jurisdiction && event.label && event.electionDate);
    assert.ok(Array.isArray(event.captures) && event.captures.length >= 3);
    assert.ok(event.captures.some((capture: any) => capture.priority === "required"));
    for (const capture of event.captures) {
      assert.ok(capture.window && capture.action && capture.rationale);
    }
  }
  const json = JSON.stringify(calendar);
  assert.match(json, /exact statutory date to confirm|exact dates not assumed/);
});
