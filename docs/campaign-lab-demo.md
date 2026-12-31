# Campaign Lab demo — runbook (built 2026-12-14)

A 15–20 minute live demo: progress since September, and the novel ways
Campaign Lab can leverage the platform. Built around one exhibit record so
every claim is one click from evidence.

## Pre-demo checklist (5 minutes before)

- [ ] Serve the **latest build**: production may lag this repo. Either
      deploy first (ops runbook, docs/ops.md) or run locally:
      `cd frontend && npm run build && npm run preview` → http://localhost:4321
- [ ] Pre-open tabs in show order: `/` · `/candidates/55924#claims` ·
      `/steward` · `/claim` · `/constituencies/gravesham`
- [ ] Have `anna/listing/candidate/` screenshots openable if Anna comes up
      (home = browse workspace, result = dossier, watchlist-paste).
- [ ] One-liner ready: *"Everything you'll see is built on your April 2025
      scrape, reused CC-BY with credit — and everything new is open data
      your network can use without us in the loop."*

## Act 1 — The exhibit: what changed since their scrape (3 min)

**Show:** homepage → scroll to **Exhibit** → *Open this record*.

- Left panel: Lenny Rolles' April 2025 published pledges ("If elected
  today, I will: Be a local champion…") from the Campaign Lab scrape.
- Right panel: what the homepage served in September 2026 — the web
  server's default page. The domain stopped being a campaign site.
- Land on `/candidates/55924#claims`: kept / no-longer-found / new counts,
  sentence-level before-and-after, and the scope note (whole-site April
  text vs homepage fetch; no replacement matched).
- **Say the honesty line out loud:** *"A missing sentence is not proof of
  removal. The record reports what the check could see — the judgement
  stays with the journalist, the steward, the voter."* Then click
  **Copy citation** — every record carries its limits into anything quoted.

Scale facts to drop here: 2,375 candidate sites, 650 constituencies,
September 2026 audit: 64% still responding, 441 gone, hundreds redirected.
One audit we caught ourselves: 88% of one vantage's "dead" sites were
bot-blocking (403/429) — hence the two-stage vantage, so *blocked is never
misread as dead*.

## Act 2 — Claim your record: the distribution loop (4 min)

**Show:** same candidate page, primary actions → *Is this your record?
Claim it* → scroll to the form. Then switch tab to **`/claim`**.

- The form, live: 3 steps, ~2 minutes, no account/password/wallet, email
  never published, one sentence of verification (campaign-domain email /
  a page you control / Democracy Club profile — example in the field).
- **The pitch:** *"This is the link you forward."* `/claim` is the whole
  journey on one plain-English page: find your record → claim in 3 steps →
  what happens next. Forwardable text + email copy is already written for
  them ([claim-distribution.md](claim-distribution.md)) — they paste, a
  candidate claims, a human verifies, the decision lands on the public
  log at `/review`. Nothing is edited silently, ever.
- If asked "who checks?": maintainers, queued for review; accepted
  corrections apply in the next publish cycle. Bot-blocked ≠ dead applies
  to claims too — verification is a person, not a heuristic.

## Act 3 — The website-monitoring digest: their network's weekly tool (4 min)

**Show:** `/steward` → *Since the last snapshots* → open *Sites that no longer resolve*.

- Grouped by action needed, worst-first: no longer resolving, parked/for-sale,
  surname-absent, redirected elsewhere, material content changes, claims
  that disappeared — each with its own caveat about what it cannot prove.
- Party and constituency rollup chips deep-link straight into filtered
  archive views.
- **Click Export CSV** (download runs live), mention *Copy as table* for
  pasting into messages/sheets. Exports carry every row from the JSON —
  and refuse rather than truncate if data fails to load.
- **The pitch:** *"This is the digest for whoever looks after a roster —
  your stewards, party digital teams, fact-check desks. It rebuilds itself
  every monthly audit (next refresh PR opens 1 January), so the answer to
  'what changed this month?' is always one page away."*

## Act 4 — The constituency lens: campaigns point it at anyone (3 min)

**Show:** `/constituencies/gravesham` → campaign-lens section.

- Response classes by party, worst-first watchlist for that seat, biggest
  published-claim losses — party-neutral by design: any campaign points it
  at any party, including its own.
- The one-line data exit (`curl` the seat JSON) under the lens: technical
  users never have to scrape HTML.
- Optional if time: `/uk` hex map — every constituency as one hex, the
  same filters as the ledger underneath it. *"What happened in Leeds
  Central?" is now a question the map answers.*

## Act 5 — Leverage surfaces beyond the website (3 min)

Pick the two that fit the room; don't demo all four:

- **Deep-linkable ledger:** every filter is a URL (`/browse?change=gone`,
  `?party=…`, `?constituency=…`) — journalists and campaigners share
  views, not screenshots. Try `?change=gone` live.
- **Open data/API:** static JSON/CSV endpoints + the record pages'
  citations; CC-BY derived text/diffs (raw HTML is never republished).
- **Agent surfaces:** the ledger is machine-consumable (MCP server,
  metered constituency API) — downstream tools can answer "which sites in
  this seat went dark?" against the same committed snapshot.
- **Anna app (screenshots):** mention-first record in chat plus the new
  browse/pin/export workspace — same snapshot, surfaced inside an AI
  assistant without model-written facts. (v0.4 built; resubmission is our
  choice, not a dependency.)

## Act 6 — What happens next, together (2 min)

- **Monthly cadence is running** — next refresh 1 January; the record
  compounds or it doesn't, and the machinery is a reviewed PR, not heroics.
- **May 2027 locals** — first live exercise; roster spike ~March. Their
  candidates are exactly the population; claim-path distribution before
  then means records arrive pre-verified.
- **France 2027** — same pipeline, second jurisdiction (presidential
  ~April 2027); the region-agnostic claim gets its evidence.
- **Funding:** NLnet Restack application submitted 14 Dec (€23,400:
  vantage hardening, claim-flow productionising, the May-2027 exercise,
  France proof). Thank them for the support letter — it materially
  strengthens the sustainability answer. *(If the signed letter hasn't
  arrived yet: "whenever it's ready, it goes in as a supplement.")*

## Anticipated questions (honest answers ready)

| Asked | Answer |
|---|---|
| "Can entries be removed / edited instantly?" | No — human review, public decision log, next-publish-cycle application. That friction is the trust model. |
| "Is 'gone' proof a site was deleted?" | No. DNS/connection failure on one audit day; outages look identical. Labels carry this everywhere. |
| "Who owns the data?" | Derived data CC-BY with Campaign Lab credit (their scrape); code AGPL-3.0. Raw HTML stays access-controlled. |
| "What stops impersonation claims?" | Verification sentence + human check + published decisions; a claim alone grants no edit access. |
| "What does it cost to run?" | Near-zero by design: static build + monthly batch audit; that is the sustainability story in one line. |
| "Long-term home?" | Open — Campaign Lab / Democracy Club / UKWA / EDGI / mySociety conversations are the succession plan; formats are documented to survive a handover. |

## Cheat sheet (URLs)

| Moment | URL |
|---|---|
| Exhibit | `/` → Exhibit → *Open this record* |
| Before/after record | `/candidates/55924#claims` |
| Claim landing page | `/claim` |
| Claim form | candidate page → *Is this your record? Claim it* |
| Decisions log | `/review#review-decisions` |
| Steward digest | `/steward` |
| Campaign lens | `/constituencies/gravesham` |
| Filtered ledger | `/browse?change=gone` |
| Distributor pack | `docs/claim-distribution.md` |
