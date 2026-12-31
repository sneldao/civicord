# Steward Desk and Watchroom — operational layer plan

> Status 2026-12-31: the Watchroom write path is live in production. Convex
> production `fleet-barracuda-329` has the steward schema/functions; WorkOS
> AuthKit production sign-in is configured on Cloudflare Pages; the active
> maintainer seat is bound to the verified WorkOS subject for
> `papaandthejimjams@gmail.com`; and the first public triage write was verified
> end-to-end as revision 1 on the Alan Cook evidence row. Token refresh,
> signed-in steward UI, public activity history and unauthenticated public
> reads were all checked. Presence, notifications, multi-organisation seats and
> a broader steward roster still do not exist. Convex is a derived operational
> layer — never the canonical evidence store.
>
> Implementation state: `/watch` renders the committed static evidence rows
> first, then progressively upgrades to the derived Convex index for
> provenance, class counts, full-text search and reactive pagination. If Convex
> is missing, unreachable or slow, the static snapshot remains usable.
> Signed-out visitors keep the public evidence and any shared triage state
> read-only.
>
> Convex state: team `papa-jams-17d93` is the Civicord boundary. Project
> `civicord` has both a cloud development deployment and production deployment
> `fleet-barracuda-329` at `https://fleet-barracuda-329.convex.cloud`. The same
> immutable December snapshot was imported into production: 598 evidence
> events, with production class totals and full-text search smoke-tested.
> `thepapajams@gmail.com` is the Convex team/login context; the production
> WorkOS steward seat is separate and belongs to `papaandthejimjams@gmail.com`.
> The production AuthKit JWT template carries `email`, `email_verified` and
> `name`, so future maintainer-seeded email invites can self-claim. The
> earlier unverified `thepapajams` steward invite is inactive. Convex
> remains a disposable derived index; `frontend/src/data/morning-ledger.json`
> remains canonical. Local development selection lives only in ignored env
> files; no tokens or admin keys are committed.

## The missing loop

Civicord can already turn a nationwide refresh into evidence rows. The missing
product layer is the loop that turns those rows into responsible action:

```text
refresh artifact
  → imported evidence events
  → triage / verification / disposition
  → steward or journalist action
  → correction, recheck, exhibit, or dismissal
  → public audit trail
  → better next refresh
```

A row such as `responding → HTTP error` is not a conclusion. It is a lead.
The operational layer records whether anyone inspected it, what they found,
what follow-up is needed, and whether the lead became routine, uncertain,
false-positive, correction-worthy, or strong enough to show a journalist.

## Non-negotiable separation

Keep three kinds of information visibly and technically separate:

| Type | Examples | Source of truth? | Mutable? |
|---|---|---:|---:|
| Evidence facts | status transition, final URL, host movement, HTTP code, fetch timestamp, artifact hash | Yes | No — append-only |
| Operational judgement | unreviewed, waiting recheck, routine, evidence lead, false positive | No | Yes |
| Audience delivery | digest, alert, CSV export, journalist tip, candidate notification | No | Derived |

Operational judgement must never overwrite or redefine fetch evidence. A human
note saying “routine migration” is itself evidence of review, not proof that
the migration was routine.

## Product shape

Two related surfaces:

- **Watchroom** — the public, read-only operational view: latest refresh,
  evidence events, review progress, dispositions and sunlight history.
- **Steward Desk** — the write-gated queue where maintainers and trusted
  roster stewards inspect rows, record dispositions, and create follow-ups.

Start with triage memory, not notifications.

## Stakeholder map

### Core maintainers — first beneficiary

Current pain: every refresh produces a flat list of leads with no memory of
what has already been inspected.

Useful workflow:

1. Open the highest-priority unreviewed queue.
2. Inspect a compact evidence packet.
3. Mark the row routine, uncertain, false-positive, correction-needed or an
   evidence lead.
4. Add a concise public note.
5. Create a recheck or correction follow-up.
6. Never have the same untouched row presented as new work again.

Value: less repeated work, cumulative review memory, and a defensible audit
trail.

### Roster stewards — wedge persona

Campaign-Lab-class stewards, Democracy Club-style data maintainers, party
digital teams-in-trust and fact-checking desks need a weekly work queue, not a
raw database. Their question is:

> Which records need action this week, what should we do about them, and what
> has already been handled?

Useful features:

- queues filtered by review class, party, seat or election type;
- workflow progress and unresolved-row export;
- shared notes and stewardship labels;
- repeat-check state;
- weekly opened/closed digest.

Value: gives institutional stewards something they can operate, not merely
inspect. They receive convenience, not privileged evidence.

### Journalists — downstream consumer

Journalists should not have to triage the raw queue. They consume the output:
verified leads, high-confidence exhibit candidates, uncertainty-preserving
evidence packets, citations and stable links.

Useful states:

- `evidence-lead` — interesting, still not a conclusion;
- `exhibit-candidate` — strong enough for inspection or drafting with caveats;
- `routine-or-benign` — probably not a story;
- `uncertain` — do not amplify yet.

Value: faster tip evaluation with less risk of overclaiming.

### Candidates and campaign agents — correction/freshness loop

The existing claim/correction path can connect directly to evidence events:

1. Civicord records a transition such as `live → connection_error`.
2. The candidate or agent reports a migration or correction.
3. The correction enters the existing review queue.
4. The operational layer links the correction to the evidence event.
5. A maintainer applies it in the next publish cycle.
6. The evidence event remains unchanged; the operational state closes with
   provenance.

Value: candidates have a practical reason to keep the record fresh, while
history remains append-only.

Do not begin with automatic candidate notifications. Consent, deliverability
and tone need a separate design.

### Researchers and archivists — boundary checkers

Researchers need immutable run manifests, artifact hashes, exportable evidence
events, and separately exportable operational dispositions. They must be able
to distinguish fetch evidence from human judgement and reproduce or challenge
either layer.

Value: operational experimentation does not contaminate the canonical public
record.

### Parties and campaign HQ — later only

They would benefit from self-monitoring dead sites, expired domains and
redirects. They receive no privileged data and no special ability to annotate
opponents. Not a first-phase audience.

### Wider public and accountability organisations

Sunlight is part of the trust model. A public operational history can show
what was reviewed, what remains uncertain, what became a correction, and what
was rejected as a false positive.

## Workflow model

Separate workflow state from judgement.

### Workflow status

- `unreviewed`
- `in-review`
- `waiting-recheck`
- `waiting-correction`
- `closed`

### Disposition

- `uncertain`
- `routine-or-benign`
- `access-or-vantage-artifact`
- `evidence-lead`
- `exhibit-candidate`
- `correction-needed`
- `false-positive`
- `no-action-useful`

### Follow-up kinds

- `repeat-fetch`
- `manual-browser-inspection`
- `archive-comparison`
- `candidate-correction`
- `roster-steward-review`
- `journalist-review`
- `no-follow-up`

## Example lifecycle

For a row such as Alan Cook’s December transition:

```text
prior: responding
current: http_error
host: reformukbromley.co.uk → uk2sitebuilder.com
final: /holding
status: 404
reviewClass: newly-unreachable
```

The operational flow should be:

1. Import the row as an immutable evidence event.
2. Show it in the `newly-unreachable` queue.
3. A steward inspects the final URL and evidence packet.
4. The steward marks it `waiting-recheck` / `uncertain`, with a public note:
   “Host now serves a generic holding page; cause not established.”
5. A later fetch either restores the row to routine or strengthens the lead.
6. If a candidate or roster steward supplies a correction, link that correction
   to the event. The original fetch evidence is never edited.

## Convex operational runbook

The first Convex backend is intentionally narrow:

- `importRuns` records immutable import provenance;
- `evidenceEvents` stores derived, append-only evidence rows keyed by `rowKey`;
- import mutations are internal functions, callable by the authenticated CLI or
  dashboard but not public browser clients;
- read queries are public because the underlying evidence rows are public;
- notifications, contact data and private notes do not exist; review-state writes are steward-gated and public by default.

Useful commands from `frontend/`:

```bash
npm run convex:sync             # push/typecheck the dev backend once
npm run convex:import-evidence  # idempotent December snapshot import
```

The canonical artifact remains `frontend/src/data/morning-ledger.json` plus its
hash in `frontend/src/data/evidence-ops-manifest.json`. Convex is a disposable
derived index. Production deployment `fleet-barracuda-329` is live and imported;
the read-path boundary was reviewed and holds: imports are internal-only,
evidence reads are public, and the static fallback renders without Convex.
Write-path additions must preserve the same boundary — review writes never
touch `evidenceEvents`.

## Conceptual data model

### `importRuns`

One immutable refresh import.

```text
id
sourceRunId
artifactUri
artifactHash
importedAt
rowCount
changedRowCount
importerVersion
```

### `evidenceEvents`

Append-only derived evidence rows.

```text
id
importRunId
rowKey
personId
personName
party
post
url
priorStatus
currentStatus
priorHost
currentHost
priorFinalUrl
currentFinalUrl
reviewClass
score
statusCode
error
evidenceRefs
rowHash
```

### `reviewStates`

Current mutable operational state.

```text
eventId
workflowStatus
disposition
publicNote
followUpKind
updatedByLabel
updatedAt
revision
```

### `reviewStateHistory`

Append-only operational decision history.

```text
eventId
previousState
nextState
publicNote
actorLabel
createdAt
```

### Later only: `watchRules` and `notificationDeliveries`

Use these only when alerts are independently justified. Start with batched
digests, not realtime notifications.

## Write-path technical design (Week 1 acceleration)

Design research 2026-12-16. This section specifies the accelerated Phase 2
implementation. It deliberately reorders the original phasing: Phase 0
taxonomy validation continues in parallel but no longer gates the minimal
write model, because `workflowStatus + disposition + publicNote` is useful
however the vocabulary evolves.

### Authentication: WorkOS AuthKit on an Astro/static frontend

Convex has a first-class WorkOS AuthKit integration, but the official client
SDKs (`@workos-inc/authkit-react`, authkit-nextjs, TanStack) assume React
frameworks. Civicord's frontend is Astro/static on Cloudflare Pages, so the
OAuth flow is implemented manually in Pages Functions. The server-side half
is framework-agnostic.

Server configuration:

- `convex/auth.config.ts` declares two `customJwt` providers exactly per the
  Convex AuthKit docs: issuers `https://api.workos.com/` (with
  `applicationID` = client ID) and `https://api.workos.com/user_management/<clientId>`,
  JWKS `https://api.workos.com/sso/jwks/<clientId>`, RS256.
- `convex.json` gains an `authKit` section so the Convex CLI auto-provisions
  a Convex-managed WorkOS team/environment. The documented templates are
  Vercel-oriented; production redirect URIs for `civicord.pages.dev` may
  need manual WorkOS dashboard configuration. Production environment
  provisioning requires Convex team admin (available).
- `WORKOS_API_KEY` is a server secret only (Convex env + Cloudflare Pages
  secret). `WORKOS_CLIENT_ID` is safe to expose publicly.

Client flow — routes inside the existing advanced-mode Pages worker
(`frontend/public/_worker.js`, which already terminates `/api/*`; auth logic
lives in an imported `auth-workos.mjs` sibling module, same pattern as
`corrections-rules.mjs`):

```text
sign-in button
  → GET /api/auth/login        302 to WorkOS authorize URL (client_id,
                               redirect_uri, response_type=code)
  → WorkOS hosted AuthKit UI
  → GET /api/auth/callback     exchanges the code by plain REST POST
                               (user_management/authenticate); seals the
                               refresh token into an httpOnly,
                               Secure, SameSite=Lax cookie (AES-GCM keyed by
                               a WORKOS_COOKIE_PASSWORD-style Pages secret)
  → client boot                ConvexClient.setAuth(tokenFetcher), where the
                               fetcher calls GET /api/auth/token, which
                               refreshes via authenticateWithRefreshToken
                               when expired and returns the short-lived
                               WorkOS access token
  → /api/auth/logout           clears the cookie
```

Spike results (verified 2026-12-16, all three items de-risked):

1. **Vanilla `ConvexClient.setAuth` — confirmed supported.** In convex
   1.51.x the browser `ConvexClient` exposes
   `setAuth(fetchToken, onChange)` where the fetcher is
   `(args: { forceRefreshToken }) => Promise<string | null | undefined>`.
   The client schedules automatic refetches from the token's `exp` (with a
   leeway) and refetches when the server rejects a token. No React
   involved. Our integration is therefore a thin fetcher that calls
   `/api/auth/token` and returns the access token or null. Mutations and
   actions are available on the same vanilla client.
2. **WorkOS token exchange is plain REST — no SDK needed in the worker.**
   `POST https://api.workos.com/user_management/authenticate` with JSON
   `{ client_id, client_secret, grant_type: "authorization_code", code }`
   returns `{ user, access_token, refresh_token }`; refresh is the same
   endpoint with `grant_type: "refresh_token"` and the refresh token.
   Both are fetch-shaped and trivially run in the Pages worker. Decision:
   hand-roll the exchange; still add `@workos-inc/node` as a dependency
   only if a real call uses it, since the checked-in integration source
   already satisfies the Build Break partner-evidence format.
   Exact authorize-URL parameters for the hosted AuthKit UI are the only
   remaining trivial lookup at implementation time.
3. **Presence vanilla contract — confirmed replicable.** Reading
   `@convex-dev/presence@0.4.1` source: the component is server-side; the
   React hook is only a convenience wrapper around a simple protocol —
   `sessionId = JSON.stringify([crypto.randomUUID(), roomId, userId])`;
   call the `heartbeat` mutation once immediately then every `interval`
   ms (default 10000); heartbeat returns `{ roomToken, sessionToken }`;
   subscribe to `list` with the `roomToken`; on `visibilitychange` hidden,
   disconnect and pause heartbeats (resume on visible); on `beforeunload`,
   `navigator.sendBeacon` a disconnect mutation to
   `${convexUrl}/api/mutation`. Replication is ~60 lines of vanilla TS in
   the existing watchroom script. Cookie sealing remains as planned:
   minimal AES-GCM via WebCrypto, no iron-session.

Steward provisioning and authorization:

- `stewards` table: `workosUserId` (from the Convex identity subject),
  `email`, `displayLabel`, `role` (`maintainer` / `steward`), `active`,
  seeded by an internal CLI-run mutation. No self-service signup carries
  write power: writes require an active steward row.
- Every write mutation loads `ctx.auth.getUserIdentity()`, rejects
  unauthenticated callers, and rejects authenticated non-stewards.
- Public read access is unchanged: review states and history are world-
  readable. Sunlight is the default, not a configuration.

### Schema additions

```text
stewards
  workosUserId    string (indexed)
  email           string
  displayLabel    string
  role            "maintainer" | "steward"
  active          boolean
  createdAt / updatedAt

reviewStates                         one per evidence event (unique eventId)
  eventId           id of evidenceEvents (indexed, unique)
  workflowStatus    unreviewed | in-review | waiting-recheck |
                    waiting-correction | closed
  disposition       uncertain | routine-or-benign | access-or-vantage-artifact |
                    evidence-lead | exhibit-candidate | correction-needed |
                    false-positive | no-action-useful
  publicNote        optional string, length-capped
  followUpKind      repeat-fetch | manual-browser-inspection | archive-comparison |
                    candidate-correction | roster-steward-review |
                    journalist-review | no-follow-up
  stewardId         id of stewards
  updatedAt         number
  revision          number (starts 1, increments per write)

reviewStateHistory                   append-only, never patched
  eventId           id of evidenceEvents (indexed)
  previous          object snapshot or null (first write)
  next              object snapshot
  publicNote        string
  stewardId         id of stewards
  stewardLabel      string (denormalised for public display)
  createdAt         number (indexed)
```

### Mutations and queries

- `setReviewState` — public mutation, internally gated: validates enum
  values with `v` validators, enforces the steward allowlist, performs
  optimistic-concurrency checking via `expectedRevision`, and writes the
  state patch plus history insert in the same transaction. Browser clients
  address evidence by the public immutable `importRunId + rowKey` pair; the
  mutation resolves that pair to the internal Convex document id. First
  write on an event may omit `expectedRevision`.
- `getReviewState(eventId)`, `listReviewStates(filter)` and
  `reviewProgress()` — public queries powering the UI. `reviewProgress`
  returns counts by workflow status and disposition for the queue header.
- `listRecentReviewActivity(limit)` — public query over
  `reviewStateHistory` for the sunlight feed, newest first.

### Presence

- `@convex-dev/presence` component installed into `convex.config.ts`,
  wrapped by project-level `heartbeat` / `list` / `disconnect` functions in
  `convex/presence.ts` with auth optional (anonymous viewers may appear as
  counts; signed-in stewards appear with labels).
- The documented client path is the React `usePresence` hook, which we do
  not have. **Day-0 spike:** implement the protocol manually in vanilla TS
  — interval heartbeats, subscribe to `list`, disconnect on
  `beforeunload` — reading the component source for the roomToken/sessionId
  contract. Fallback if the component does not fit vanilla usage: a
  hand-rolled `presenceSessions` table with a cron reaper; the realtime
  showcase value is identical, the component-evidence value is lost.
- Room design: one `watchroom` room for the public page. UI shows a count
  plus steward labels ("2 stewards reviewing") in the header.

### UI changes

`/watch`:

- header gains a steward sign-in/out control and the presence indicator;
- signed-in stewards see disposition controls in the evidence detail panel:
  workflow status select, disposition select, public note input, follow-up
  kind, optimistic-concurrency error surfacing ("someone else updated this
  row — refresh");
- queue gains workflow-status filter chips and a progress header
  ("147 of 598 reviewed · 23 evidence leads · 61 routine");
- signed-out visitors see the same states read-only — dispositions are
  public judgement, labelled as judgement, never merged into evidence rows.

`/steward` (second priority, first cut line):

- queue progress overview, unreviewed counts by class;
- live recent-activity feed from `reviewStateHistory`;
- entry points into pre-filtered `/watch` queues.

### What stays true regardless

- Review writes never modify `evidenceEvents` or the canonical artifact.
- Review states are disposable derived operational state: exportable,
  rebuildable, and clearly labelled as human judgement in UI and exports.
- No notifications, contact collection, private notes or multi-organisation
  workspaces in Week 1.

## Phases

### Phase 0 — validate evidence semantics

Before building the operational queue, manually inspect a stratified sample:

- 10 newly-unreachable;
- 10 access-blocked;
- 5 restored/repointed;
- 5 domain-signal;
- 5 redirect-shift;
- representative status/attestation shifts.

Purpose: measure class noise, refine disposition vocabulary, and avoid
building an efficient queue around weak classifications.

### Phase 1 — immutable import and read-only Watchroom

Build:

- import manifest;
- idempotent event import;
- public evidence-event feed;
- run provenance and artifact hashes;
- queue counts and review-progress placeholders.

No accounts, notifications or contact data. This phase is backend-independent
and can start before Convex is connected.

### Phase 2 — maintainer-only Steward Desk

**Accelerated into the Build Break Week 1 sprint** — see the write-path
technical design above. Add write-gated review states, dispositions, public
notes, filters, progress, and export. Start maintainer-only. Do not begin
with multi-organisation account complexity.

This is the first phase where Convex becomes genuinely useful: shared mutable
queue state, live updates, server-side transition validation and operational
history.

### Phase 3 — public sunlight and feedback loop

Add:

- public review-decision history;
- static export of review states;
- links from Morning/Steward rows into operational state;
- repeat-fetch queues;
- correction linkage.

Operational outcomes may influence future review priority, but never rewrite
fetch evidence.

### Phase 4 — alerts and watchlists

Only after triage precision is known. Start with batched digests, not realtime
notifications. Candidate notifications remain later and require explicit
consent design.

### Phase 5 — multi-steward collaboration

Add authenticated stewards, assignments, organisation workspaces and possibly
private notes only if public sunlight proves insufficient. This is the strongest
long-term fit for Convex.

## Where Convex fits

Convex is a candidate implementation for Phases 2–5 because it provides:

- shared mutable operational state;
- live updates across open steward sessions;
- server-side validation of state transitions;
- append-only operational history;
- future auth and notification actions.

It is not required for Phase 1 and must remain disposable. Canonical evidence
artifacts stay as static/open files with stable IDs and hashes. If Convex is
removed, the project loses operational convenience, not civic evidence.

## Risks and controls

| Risk | Control |
|---|---|
| Operational judgement mistaken for evidence | Separate labels, tables, UI language and exports |
| Premature accusation | Human review, cautious dispositions, exhibit threshold |
| Alert fatigue | Batch digests first; no realtime alerts in v0 |
| Privacy scope creep | No contact data until alerts are independently justified |
| Vendor lock-in | Derived state only; canonical artifacts remain outside Convex |
| Hidden stewardship | Public notes and decision history by default |
| Duplicate sources of truth | Immutable run IDs, artifact hashes, idempotent imports |
| Party misuse | Same public evidence for everyone; no privileged annotation |

## Initial decisions

1. Primary operator: maintainers and roster stewards first; journalists consume
   triaged output rather than operating the raw queue.
2. Dispositions and concise notes are public by default. No private notes in
   the first version.
3. Build the layer as product infrastructure first. Build Break is a possible
   bonus/deadline, not the reason for the architecture.
4. Convex account selection is settled: `thepapajams@gmail.com`, team
   `papa-jams-17d93`. Steward authentication uses WorkOS AuthKit with a
   maintainer-controlled allowlist; the repository records only non-secret
   team/project slugs and client IDs, never tokens or API keys.
