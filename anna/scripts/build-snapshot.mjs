#!/usr/bin/env node
// Build the Civicord Anna snapshot from the committed ledger data.
//
//   node --experimental-strip-types anna/scripts/build-snapshot.mjs [out-dir]
//
// Imports ../../mcp/ledger.mjs — the same module the MCP server and the human
// pages use, so an Anna answer cannot drift from the site it cites. Writes
// index.json + seats/<slug>.json (one file under 4 MB total would do; sharding
// keeps lazy loading cheap either way). Output is deterministic: keys are
// emitted in a fixed order and seat files iterate the ledger order, so a
// re-run on unchanged data is byte-identical. Requires Node >= 22.6.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { leadLine, seatAnswer, seats, totals } from "../../mcp/ledger.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.argv[2] ?? join(here, "..", "bundle", "data");

mkdirSync(join(outDir, "seats"), { recursive: true });

const t = totals();

// One seatAnswer pass feeds both the index (stats/outcomes for offline
// browse+filter) and the per-seat files — they cannot drift apart.
const answers = new Map();
for (const s of seats) {
  const a = seatAnswer(s.slug);
  if (!a.error) answers.set(a.seat.slug, a);
}

const index = {
  auditDate: t.auditedAt,
  auditLabel: t.auditedAt,
  limits: t.limits,
  record: t.record,
  totals: {
    candidates: t.candidates,
    websites: t.websites,
    audited: t.audited,
    live: t.live,
    gone: t.gone,
    constituencies: t.constituencies,
    changeSignals: t.changeSignals,
  },
  standingLine:
    "This is a public ledger of what an automated check could see. It is not a finding about anyone's conduct.",
  seats: seats.map((s) => {
    const a = answers.get(s.slug);
    const st = a?.seat.stats ?? {};
    const outcomes = {};
    for (const c of a?.perCandidate ?? []) outcomes[c.outcome] = (outcomes[c.outcome] ?? 0) + 1;
    return {
      slug: s.slug,
      name: s.name,
      region: s.region,
      stats: {
        sites: st.sites ?? 0,
        live: st.live ?? 0,
        gone: st.gone ?? 0,
        redirected: st.redirected ?? 0,
        http_error: st.http_error ?? 0,
      },
      outcomes,
      candidates: (s.candidates ?? []).map((c) => ({ name: c.name, party: c.party })),
    };
  }),
};

writeFileSync(join(outDir, "index.json"), JSON.stringify(index, null, 0) + "\n");

let written = 0;
let totalBytes = 0;
for (const s of seats) {
  const a = answers.get(s.slug);
  if (!a) continue;
  const doc = {
    seat: { slug: a.seat.slug, name: a.seat.name, region: a.seat.region, stats: a.seat.stats },
    speech: a.speech,
    limits: a.limits,
    perCandidate: a.perCandidate.map((c) => ({
      name: c.name,
      party: c.party,
      outcome: c.outcome,
      story: c.story,
    })),
    recordedSentencesMissing: a.recordedSentencesMissing,
    lead: a.lead ? { name: a.lead.name, text: a.lead.text } : null,
    leadLine: leadLine(a.lead),
    record: a.record,
    source: a.source,
  };
  const body = JSON.stringify(doc, null, 0) + "\n";
  writeFileSync(join(outDir, "seats", `${a.seat.slug}.json`), body);
  written += 1;
  totalBytes += body.length;
}

console.log(
  `wrote index.json + ${written} seat files to ${outDir} ` +
    `(${(totalBytes / 1024).toFixed(0)} KiB of seats)`,
);
