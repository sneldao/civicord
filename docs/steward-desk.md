# Steward Desk and Watchroom — operational layer plan

> Status 2026-12-15: **approved as the next bounded product exploration**.
> Start with backend-independent evidence operations and a read-only Watchroom.
> Convex is a derived operational layer — never the canonical evidence store.
>
> Implementation state: `/watch` is now a live-readonly Watchroom. It renders
> the committed static evidence rows first, then progressively upgrades to the
> derived Convex index for provenance, class counts, full-text search and
> reactive pagination. If Convex is missing, unreachable or slow, the static
> snapshot remains usable. Shared review writes and notifications still do not
> exist.
>
> Convex state: the owner has confirmed `thepapajams@gmail.com` as the intended
> account and team `papa-jams-17d93` as the Civicord boundary. Project
> `civicord` has both a cloud development deployment and production deployment
> `fleet-barracuda-329` at `https://fleet-barracuda-329.convex.cloud`. The same
> immutable December snapshot was imported into production: 598 evidence
> events, with production class totals and full-text search smoke-tested.
> Convex remains a disposable derived index; `frontend/src/data/morning-ledger.json`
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
- no review-state writes, notifications, contact data or private notes exist.

Useful commands from `frontend/`:

```bash
npm run convex:sync             # push/typecheck the dev backend once
npm run convex:import-evidence  # idempotent December snapshot import
```

The canonical artifact remains `frontend/src/data/morning-ledger.json` plus its
hash in `frontend/src/data/evidence-ops-manifest.json`. Convex is a disposable
derived index. Do not deploy or wire a production Convex deployment until the
public read-path boundary and build/runtime configuration have been reviewed.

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

Add write-gated review states, dispositions, public notes, filters, progress,
and export. Start maintainer-only. Do not begin with multi-organisation
account complexity.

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
4. Do not connect Convex until the intended account is selected. The owner
   wants to use a different Convex account from the one currently signed into
   the CLI. Authentication handoff: the owner chooses/approves the account;
   the repository records only non-secret team/project slugs, never tokens.
