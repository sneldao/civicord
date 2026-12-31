# Build Break (buildbreak.sh) — Week 1 execution note

> Decision record revised 2026-12-16. Event runs 2026-12-14 → 2027-01-15.
> Current decision: **enter Week 1 immediately with the bounded read-only
> Watchroom submission** (entries are editable until close), then upgrade it
> in-week with the steward write path — WorkOS auth, triage mutations,
> realtime presence, video demo and social launch — per the sprint plan
> below. Do not widen the product around Photon, Treg or Revyl merely because
> they are the visibly emphasised Week 1 partners.
>
> Canonical product plan: [steward-desk.md](steward-desk.md).
> Public evidence-based build log: [../hackathon.md](../hackathon.md).
>
> **2026-12-31 update:** this is now a historical Week 1 execution record,
> not the current implementation status. The steward write path described as
> upcoming below is live in production: WorkOS AuthKit sign-in, a bound
> maintainer seat, public triage mutation, revisioned append-only history and
> token refresh were verified end-to-end. Realtime presence, the video demo
> and social launch remain separate unfinished launch work. Use
> [steward-desk.md](steward-desk.md) and [ops.md](ops.md) for current state.

## Event facts

- Five-week virtual build event run by Convex with partner prizes. Machine-
  readable reference: <https://buildbreak.sh/llms-full.txt>.
- Each week requires an app built with **Convex and at least one other Build
  Break partner**. The second partner does not have to be one of the visibly
  emphasised weekly partners; Daytona is a valid partner when repository
  evidence proves real use.
- Judges and agents inspect the repo/project. Docs or prose alone are not
  partner evidence; checked-in source, scripts, config or CI are required.
  Build tooling can count when honestly identified as build tooling.
- Submission requires sign-in on buildbreak.sh, a live URL and a public GitHub
  repo. One submission per person/team per week; entries can be edited until
  that week closes.
- Week 1 closes **Sunday 2026-12-20 at 11:59 PM PT**.
- The official log format expects root `hackathon.md` with accurate partner
  evidence and dated entries. Pre-Build-Break work is grouped as
  `before Build Break`.

## Why this is now a coherent Week 1 entry

The original concern was that Convex might be a hackathon bolt-on. The bounded
implementation avoids that by keeping the civic evidence boundary explicit:

1. `frontend/src/data/morning-ledger.json` remains the canonical immutable
   artifact.
2. Convex stores only a disposable derived operational index.
3. Every imported evidence event carries the canonical artifact URI/hash.
4. The public `/watch` page renders committed static rows first and uses
   Convex as progressive enhancement.
5. If Convex is missing, unreachable or slow, the static snapshot remains
   usable.
6. No contact collection, notifications, private notes, mutable steward writes
   or canonical edits are part of Week 1.

Daytona is also a real operational fit rather than a contrived integration:
this Mac is CPU/disk-constrained, while the frontend verification build is
large. The checked-in runner creates an isolated node22 sandbox, copies only
the workspace, installs dependencies, runs the same checks, can download the
built `dist`, and can expose a private signed preview URL.

## Implementation state at the Week 1 decision point

Convex production:

- project `civicord`, team `papa-jams-17d93`;
- production deployment `fleet-barracuda-329`;
- public deployment URL `https://fleet-barracuda-329.convex.cloud`;
- schema deployed with `importRuns`, `evidenceEvents` and
  `evidenceClassCounts`;
- full-text search index over imported evidence rows;
- internal, idempotent import mutations; no public write mutations;
- the same immutable 598-row December snapshot imported into production;
- production smoke checks verified class totals and a full-text search row.

Watchroom frontend:

- `/watch` renders static committed rows as the fallback;
- when `PUBLIC_CONVEX_URL` is configured it subscribes reactively to import
  provenance, class counts and paginated evidence events;
- live pagination loads 60 rows at a time;
- class filtering and Convex full-text search are wired;
- artifact hash agreement is surfaced in the provenance card;
- invalid/unreachable Convex falls back to the static snapshot;
- shared steward review writes remain deliberately absent.

Daytona verification:

- `frontend/scripts/verify-daytona.mjs` is the checked-in reproducible
  workflow;
- `npm run verify:daytona` runs `npm run check && npm test` remotely;
- `npm run build:daytona` additionally downloads the built `frontend/dist`;
- `npm run preview:daytona` keeps the sandbox temporarily and exposes a
  private signed preview URL;
- the runner uses restricted egress by default, sandbox labels, lifecycle
  deletion and spot capacity when available;
- verified run: 5,415 pages, 110,114 internal links, 0 broken links, OG/API
  checks passed.

## Week 1 sprint plan of record

<!-- detailed competitive analysis and strategy: docs/local/buildbreak-strategy.md (gitignored, local only) -->

Plan of record 2026-12-16. Technical design lives in
[steward-desk.md](steward-desk.md).
Deadline: **Sunday 2026-12-20 11:59 PM PT** (~4.5 days from 2026-12-16).

Workstreams:

1. **WorkOS-gated steward sign-in** — the long pole; gates everything.
   Convex has a first-class WorkOS AuthKit integration, but the official
   client SDKs cover React frameworks only, so the Astro/static frontend
   implements the OAuth flow manually in the Pages worker. Convex-managed
   WorkOS team provisioning is the preferred path.
2. **`setReviewState` mutation + validation + append-only history** —
   transactional dual-write to `reviewStates` and `reviewStateHistory`,
   with the steward allowlist enforced server-side.
3. **Triage UI** — steward mode in `/watch` (disposition controls on the
   selected event, workflow filters) and `/steward` as the operations desk
   (queue progress, recent activity feed). Signed-out visitors keep the
   public read-only view — sunlight is preserved.
4. **Realtime presence + demo script** — `@convex-dev/presence` with a
   vanilla heartbeat client (spike-verified), plus the two-window sync demo
   and the quantified evidence narrative.
5. **Video demo (2–3 min)** — scripted: problem → live watchroom → steward
   sign-in → triage a row → second window updates live + presence →
   evidence boundary/hash verification → Daytona reproducible verification.
6. **Launch mechanics** — social post tagging the partners used; submit the
   entry immediately and edit it as pieces land (entries are editable until
   the week closes; the same app may re-enter later weeks).

Sequence:

```text
Day 0 (Tue 16): submit current entry; spike presence vanilla usage and the
                manual WorkOS flow end-to-end in dev. [spikes DONE]
Day 1 (Wed 17): WorkOS auth working in dev (login → callback → token →
                Convex setAuth); steward provisioning + allowlist.
Day 2 (Thu 18): reviewStates/reviewStateHistory schema + setReviewState
                mutation + tests; port the Daytona verify runner to the
                official @daytonaio/sdk automation API.
Day 3 (Fri 19): triage UI in /watch and /steward; presence.
Day 4 (Sat 20 daytime PT): production deploy (Convex prod, WorkOS prod env,
                Pages), live two-window QA, record video, post social,
                final submission edit before 11:59 PM PT.
```

Cut lines, in order of first-to-drop:

1. **Presence** — nice showcase, not load-bearing. Fallback: hand-rolled
   heartbeat table, or drop entirely.
2. **`/steward` desk surface** — `/watch` steward mode alone still demos.
3. **The whole write path** — if WorkOS is not end-to-end in dev by end of
   Day 2, stop sinking time: the read-only submission already in the
   gallery stands for Week 1, and the finished write path re-enters in
   Week 2 (re-entry is explicitly allowed).

Evidence/log updates required when pieces land:

- `hackathon.md`: partner stack becomes `convex, daytona, workos`; auth
  field becomes WorkOS AuthKit; components field gains
  `@convex-dev/presence` (if used); dated entries per partner workstream.
- Daytona SDK port: `@daytonaio/sdk` in `frontend/package.json` and
  `DAYTONA_API_KEY` env usage in the runner, with the CLI kept as fallback.
- Submission copy: Daytona described honestly as reproducible build /
  verification tooling; WorkOS as steward authentication.

## Remaining Week 1 checklist

Completed:

- canonical Cloudflare Pages redeployed from the production-Convex build;
- `/`, `/morning`, `/watch` and `/steward` verified live;
- `/watch` verified against production Convex on desktop and mobile;
- `hackathon.md` created with Convex + Daytona evidence;
- GitHub repository confirmed public;
- implementation and build log committed and pushed to `main`.

Still required:

1. Sign in at <https://buildbreak.sh> and submit the live URL plus repo
   **immediately** — entries are editable until close, so there is no cost
   to being in the gallery now and upgrading in-week.
2. Execute the sprint plan above.
3. In the submission copy, describe Daytona honestly as reproducible build /
   verification tooling, not as a user-facing runtime feature.

## Non-goals for Week 1

Revised 2026-12-16: two earlier non-goals — "no authentication" and "no
mutable review states" — are deliberately reversed by the Week 1 sprint.
Rationale: visible reactivity is the clearest gap in the read-only
submission, the write path is product-real regardless (it is exactly
Phase 2 of the steward-desk plan, not bolt-on scope), and the taxonomy-
validation concern applies to vocabulary refinement rather than to the
minimal `workflowStatus + disposition + publicNote` model, which is useful
however the taxonomy evolves. The reversal is recorded here rather than
silently edited away.

- No notifications, SMS/email capture or contact database.
- No Treg enrichment or per-call external data dependency.
- No multi-organisation account model — maintainer-allowlisted stewards only.
- No private notes; dispositions and notes stay public by default.
- No crawling inside Convex.
- No migration of canonical evidence storage into Convex — review states are
  operational judgement, disposable and separately exportable.
- No forced use of Photon/Treg/Revyl merely because they are visible this week.

## What would make a later week stronger

The Week 1 submission is infrastructural. Later weeks can build on it if the
partner fit is real:

- notifications only after triage precision and consent copy are designed;
- steward authentication only when shared review writes are actually needed;
- monitoring only if it observes the real import/refresh path;
- additional data providers only if their semantics can be reconciled with
  Civicord's evidence model.

The strategic win is not “we used Convex”. It is:

> A steward can process a refresh without reprocessing it next week, while the
> public can still inspect the immutable evidence independently of the vendor
> backend.
