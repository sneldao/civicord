# Archil Holiday Hackathon — evidence-refresh agent

> Decision record and operating plan, written 2026-12-15 ~03:45 GMT.
> Submission deadline: **2026-12-14 23:59 PT = 2026-12-15 07:59 GMT**.

## Verdict

Enter, but only as a hard-timeboxed infrastructure sprint. Archil is a genuine
fit for Civicord because the project already needs repeatable, parallel,
artifact-preserving website refreshes; it is not a fit if the entry becomes a
shallow chatbot over the existing dataset.

The floor for entering is reusable monitoring infrastructure plus a public demo
asset. The prizes are mostly Archil credits, so this must not be treated as a
funding substitute for NLnet or as permission to displace outreach.

## Access and proof status

- **03:58 GMT — access proof passed.** API key created through the Archil
  console (stored only in local `.env`, never committed), disk
  `civicord-evidence-refresh` / `dsk-00000000002bb44a` created, object
  write/read verified, and `disk.exec` fetched `https://example.com` with
  HTTP 200. The abort gate did not trigger.
- **04:13 GMT — bounded worker proof passed.** 12 unique URLs across 2 shards:
  12/12 evidence rows returned, 7 normalized bodies stored, 0 worker errors;
  merged digest written locally and to the Archil disk. This exposed and fixed
  two orchestration bugs before scale: recursive object listing is required, and
  the crawl date must come from the clock rather than the run id prefix.
- **04:16–04:22 GMT — full roster run completed clean.** 2,136 unique URLs
  (2,375 candidate rows), 72/72 host-aware shards returned, 0 worker errors,
  1,127 normalized text bodies stored. Status counts on unique URLs: 1,127
  live, 432 http_error, 338 dns_error, 105 connection_error, 69 timeout, 62
  robot_denied, 3 other_error. Subject-level comparison against the prior
  published audit produced 598 changed candidate rows. Local artifacts:
  `data/out/archil_refresh_full20261215T0416Z/`; Archil prefix:
  `civicord-refresh/full20261215T0416Z` on disk `dsk-00000000002bb44a`.
- **04:27 GMT — artifact-only repair completed.** The first worker read page
  text for per-subject surname checks through a duplicated `pages/` path, so
  shared-URL rows carried null checks. `repair-name-checks.py` recomputed the
  checks from the already stored normalized text — no campaign site was
  refetched — repairing 1,119 rows across 72 result files; the fixed worker now
  reads the correct path for future runs.
- **05:20 GMT — submission assets completed.** The 1m49s narrated demo was
  rendered from the real run evidence, uploaded unlisted to YouTube, processing
  checks completed with no issues found, and the required X entry post was
  published with repo + video links, `@archildata`, and `#ArchilHolidayHack`.

## Entry concept — Civicord Evidence Refresh Agent

A bounded agentic batch run that does real work on Archil:

1. Seed an Archil disk with the public candidate roster and prior audit state.
2. Split candidate websites into host-aware shards so repeated URLs on one host
   stay in one worker and no host is hammered concurrently.
3. Launch serverless `disk.exec` workers. Each worker fetches its shard once,
   respects robots.txt through the existing recrawl protocol, and writes its
   evidence JSONL plus normalized page text directly to the shared Archil disk.
4. A merger reads every shard, writes a run manifest, compares the new liveness
   state with the prior audit, and emits a steward digest of transitions and
   inconclusive rows.
5. The README and video show the actual Archil artifacts: input shard files,
   worker output JSONL, normalized text files, merged manifest, and digest.

The existing Civicord pipeline is the library. The hackathon-new work is the
Archil orchestration, artifact layout, shard worker, merger, and demo evidence.

## Why this is honest Archil usage

- **Durable disk:** input shards, per-worker JSONL, normalized text bodies,
  merged manifests and digests persist beyond individual executions.
- **Serverless execution:** each shard runs in a fresh microVM against the same
  mounted disk.
- **Real work:** the output is a fresh evidence refresh of political campaign
  websites, not a synthetic example dataset.
- **Bounded crawl etiquette:** one fetch per roster URL per run, host-aware
  shard placement, robots.txt respected, timeouts capped, no raw HTML retained.

## Non-goals

- No migration of Civicord's canonical storage or publication identity to
  Archil.
- No claim that Archil is an archive or a permanent preservation layer.
- No LLM-written factual claims about candidates. If an LLM is used at all, it
  may only orchestrate or summarize from quoted machine artifacts; deterministic
  merge logic remains the source of truth.
- No broad product redesign, frontend work, or Anna resubmission work inside
  this sprint.

## Hard gates and schedule

Times are GMT on 2026-12-15.

| Time | Gate / work |
| --- | --- |
| 03:45–04:25 | **Access spike.** Prove sign-in/API key, disk creation, write/read, and one `disk.exec` HTTPS fetch. If any of these are not proven by 04:25, abandon. |
| 04:25–05:45 | Implement shard preparation, worker runner, merge/digest, and local tests. |
| 05:45–06:25 | Run a bounded proof shard, inspect artifacts, then scale toward the full roster only if the proof is clean. |
| 06:25–07:15 | README evidence section, demo capture/video assets, final verification. |
| 07:15–07:45 | Public X post and buffer. The post is the entry. |
| 07:59 | Hard deadline. |

## Submission checklist

- [x] Public GitHub repo contains the new Archil worker/orchestrator code.
- [x] README says what the project does, how to run it, and exactly how Archil
      is used.
- [x] Demo video is unlisted on YouTube and shows the run working:
      <https://youtu.be/zQ9zKHrj-Zc>. Upload/processing checks completed with no issues found.
- [x] X post links the repo and video, tags `@archildata`, and uses
      `#ArchilHolidayHack`: <https://x.com/thisyearnofear/status/2132707119577313620>.
- [x] The demo distinguishes measured evidence from prior audit state and does
      not overclaim permanence, completeness, or archival status.

## Operational notes

- `frontend/src/data/candidates.json` is the portable seed source when the
  gitignored pipeline CSVs are absent locally: it carries person id, name,
  website URL, prior status, final URL and redirect state for all 2,375 rows.
- The existing `civicord.recrawl` module already implements the desired fetch
  semantics: robots.txt, normalized text only, no raw HTML, protocol versioning.
  Reuse it rather than inventing a second crawler in the worker.
- Keep artifacts small. JSONL manifests and normalized text are enough; do not
  mirror images, media, or raw HTML into the demo disk.
