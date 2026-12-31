# Hackathon log

- **Project:** Civicord Watchroom
- **Event:** Build Break
- **What it does:** Civicord Watchroom turns immutable campaign-website evidence transitions into a reactive public review queue while keeping the static evidence artifact canonical.
- **Live app:** https://civicord.pages.dev
- **Repo:** https://github.com/sneldao/civicord
- **Frontend:** Other
- **Convex deployment:** https://fleet-barracuda-329.convex.cloud
- **Components:** none
- **Partner stack:** convex, daytona, workos
- **Convex features:** schema, tables, indexes, full-text search, queries, mutations, realtime queries, paginated queries, WorkOS AuthKit authentication
- **Auth:** WorkOS AuthKit
- **AI models:** none
- **Started:** 2026-09-07T20:52:17Z
- **Last updated:** 2026-12-31T23:02:49Z

## Partner evidence

- **Convex:** schema, tables, indexes, full-text search, internal import mutations, public queries, reactive paginated browser subscriptions, steward-gated public triage mutations and append-only operational history (`frontend/convex/schema.ts`, `frontend/convex/evidenceOps.ts`, `frontend/convex/reviewOps.ts`, `frontend/convex/stewards.ts`, `frontend/scripts/import-evidence-ops-convex.mjs`, `frontend/src/scripts/watchroom.ts`)
- **Daytona:** build tooling, reproducible isolated frontend verification and private preview sandboxes with restricted egress, lifecycle policies, labels and spot capacity (`frontend/scripts/verify-daytona.mjs`, `frontend/package.json`)
- **WorkOS:** production AuthKit hosted sign-in, sealed HttpOnly session cookie, access-token refresh, steward seat binding and Convex custom-JWT authentication (`frontend/public/auth-workos.mjs`, `frontend/convex/auth.config.ts`, `frontend/convex.json`, `frontend/convex/stewards.ts`)

## Log

### before Build Break
Civicord already had a static Astro public record, candidate and constituency
pages, correction-review APIs, open data snapshots, and a nationwide pipeline
for checking whether candidate websites still resolved. The canonical evidence
model was file-based and exportable rather than dependent on a hosted backend.

### 2026-12-14 - 3f61efc
Hydrated the roster digest from its JSON export and made the
claim-your-record path directly forwardable, tightening the public surfaces
that the Watchroom now links back into (`frontend/src/pages/steward.astro`,
`frontend/src/pages/claim.astro`).

### 2026-12-15 - 31a9ee9
Built the December evidence-refresh path into the product: Archil worker
output became a 598-row Morning Ledger, and the first backend-independent
Watchroom rendered immutable evidence events, review classes, evidence packets,
default triage states and explicit non-goals (`scripts/archil/run-refresh.mjs`,
`frontend/src/data/morning-ledger.json`, `frontend/src/pages/watch.astro`).

### 2026-12-15 - 6814218
Connected the Watchroom evidence index to Convex without moving canonical
evidence into the vendor backend. Added immutable import provenance,
append-only evidence events, internal idempotent import mutations, public read
queries, indexes and a repeatable importer; the first development import wrote
598 rows and a repeat import skipped all 598 with zero conflicts
(`frontend/convex/schema.ts`, `frontend/convex/evidenceOps.ts`,
`frontend/scripts/import-evidence-ops-convex.mjs`).

### 2026-12-15 - 48febdb
Made `/watch` live-readonly and production-shaped. The browser keeps the
committed static rows as a fallback, then uses Convex realtime subscriptions,
class counts, full-text search and experimental paginated subscriptions when a
deployment URL is configured. Added class-count maintenance, search backfill
repair, bounded pagination and immutable-import conflict protection
(`frontend/src/scripts/watchroom.ts`, `frontend/convex/evidenceOps.ts`,
`frontend/convex/schema.ts`).

Added the checked-in Daytona verification runner and used it to build and test
the frontend in an ephemeral node22 sandbox outside the resource-constrained
Mac. The verified run used restricted egress, spot capacity, labels and
lifecycle deletion; it built 5,415 pages, checked 110,114 internal links with
zero broken links, and exposed only a private signed preview URL
(`frontend/scripts/verify-daytona.mjs`, `frontend/package.json`).

Deployed the Convex functions to the project production deployment at
https://fleet-barracuda-329.convex.cloud and imported the same immutable
598-row snapshot. Production smoke checks returned the expected class totals,
a repeat production import skipped all 598 rows with zero conflicts, and the
Ammar Waraich row was returned through full-text search with the canonical
artifact hash `sha256:168a7a433ef1fb7df4d84636b2e7c46b098e151a3288aec04dfdb41bdd30f610`.

Built the production frontend in Daytona with the production Convex URL,
brought `frontend/dist` back to the operator checkout, and deployed it manually
to the canonical Cloudflare Pages project as `d4dcf52d.civicord.pages.dev`.
Live verification on https://civicord.pages.dev returned 200 for `/`,
`/morning`, `/watch` and `/steward`; `/watch` verified the artifact hash
reactively, paginated 60 → 120 rows, filtered the 34-row domain-signal class,
returned the Ammar Waraich search row, and showed no horizontal overflow at
desktop or 390px mobile widths.

### 2026-12-31 - a1bb8f1…3d90738
Shipped the task-shaped public evidence batch: citation-ready candidate
evidence packs, account-free RSS evidence feeds, an election-window capture
calendar, versioned and checksummed research releases, correction-resolution
visibility, and Kenya payment-aware checking with revocation semantics,
published processor/payee expectations and English/Kiswahili recipient-
confirmation warnings (`frontend/src/lib/evidence-pack.ts`,
`frontend/src/lib/feeds.ts`, `frontend/src/data/election-calendar.json`,
`frontend/src/data/research-release.json`, `frontend/src/pages/research.astro`,
`frontend/src/pages/kenya.astro`).

Completed the steward write path in production. WorkOS AuthKit production
sign-in is configured through the Pages worker with a sealed HttpOnly session
and refresh-token exchange; Convex production validates the WorkOS JWT,
binds steward seats by verified subject, exposes public triage state and
enforces steward-only writes. The first authenticated maintainer write on the
Alan Cook evidence row saved publicly as revision 1 with workflow
`waiting-recheck`, disposition `uncertain` and follow-up `repeat-fetch`;
unauthenticated public queries expose the same state and append-only history.
Access-token refresh and duplicate-seat repair were also verified. The
production AuthKit JWT template was then configured with `email`,
`email_verified` and `name`; a refreshed production token carried the email
claim needed for future maintainer-seeded invite self-claiming
(`frontend/public/auth-workos.mjs`, `frontend/convex/auth.config.ts`,
`frontend/convex/reviewOps.ts`, `frontend/convex/stewards.ts`,
`frontend/src/scripts/watchroom.ts`).

Verified the production build remotely in Daytona at the final source commit:
astro check 0 errors, 108/108 focused tests, 5,419 pages, 150,170 internal
links with 0 broken links, OG 0/650 missing and API 0 missing. The deployed
bundle references production Convex only. Live browser and HTTP verification
covered evidence-pack copy, Kenya payment warnings, research-release hashes,
RSS/API artifacts, WorkOS redirect/session/refresh, live pagination/search,
signed-in steward controls, revisioned public activity and desktop/mobile
overflow. The final artifact was deployed as `c7fc1b9b.civicord.pages.dev`.
Daytona sandboxes used for the verification were deleted after use.
