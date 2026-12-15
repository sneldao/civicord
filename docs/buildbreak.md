# Build Break (buildbreak.sh) — Week 1 execution note

> Decision record revised 2026-12-15. Event runs 2026-12-14 → 2027-01-15.
> Current decision: **enter Week 1 with the bounded Civicord Watchroom
> submission**, using Convex plus Daytona. Do not widen the product around
> Photon, Treg or Revyl merely because they are the visibly emphasised Week 1
> partners.
>
> Canonical product plan: [steward-desk.md](steward-desk.md).
> Public evidence-based build log: [../hackathon.md](../hackathon.md).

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

## Current implementation state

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

## Remaining Week 1 checklist

Completed:

- canonical Cloudflare Pages redeployed from the production-Convex build;
- `/`, `/morning`, `/watch` and `/steward` verified live;
- `/watch` verified against production Convex on desktop and mobile;
- `hackathon.md` created with Convex + Daytona evidence;
- GitHub repository confirmed public.

Still required:

1. Commit and push `hackathon.md`, docs and the implementation.
2. Sign in at <https://buildbreak.sh> and submit the live URL plus repo before
   the Week 1 deadline.
3. In the submission copy, describe Daytona honestly as reproducible build /
   verification tooling, not as a user-facing runtime feature.

## Non-goals for Week 1

- No notifications, SMS/email capture or contact database.
- No Treg enrichment or per-call external data dependency.
- No authentication or multi-steward write model.
- No mutable review states until the triage taxonomy has been manually tested.
- No crawling inside Convex.
- No migration of canonical evidence storage into Convex.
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
