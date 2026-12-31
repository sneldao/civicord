# Civicord

**An auditable public record of what political campaigns published** — which
URLs still respond, where they redirect, and what content changed. Built as a
public good: free to read, openly licensed, and designed to work for **any
democracy**. The **United Kingdom is the genesis dataset** (2,375 candidate records,
650 jurisdictions); the pipeline itself is region-agnostic.

Built on [Campaign Lab's April 2025 candidate-website scrape](https://github.com/CampaignLab/candidate-website-scrape),
keyed on [Democracy Club](https://candidates.democracyclub.org.uk/) person IDs,
and extended backwards via the Wayback Machine. The UK has the canonical roster
and a national election web crawl, but nobody joins them into per-candidate,
longitudinal change tracking as open data. The US analogues are EDGI's
web-monitoring and the Library of Congress's Elections Web Archive — see
[RESEARCH.md](RESEARCH.md).

## Status

**2026-12-31 UTC · Public wayfinding and correction-journey coherence pass
deployed** (`3e2c3a32.civicord.pages.dev`, source commit `a7ad9eb`). The
public surface now uses one navigation vocabulary — Archive, Findings,
Changes, Corrections, Methodology, About — including the homepage, with
mobile essentials reduced to Archive, Findings, Changes, Correct and Jump.
`/correct` is the audience-neutral correction orientation; `/claim` remains
candidate- and agent-specific; `/review` leads with the public queue and
keeps maintainer token controls inside a maintainer sign-in disclosure.
Candidate records put before/after evidence and correction ahead of
operational diagnostics, secondary actions move into overflow, and local
storage is labelled “Save on device” rather than “Follow”. Browse opens as
the Archive with search/status primary and advanced comparison filters
collapsed; Kenya leads with campaign-link checking and UK findings use a
semantic heading. Verification: 92/92 focused tests, astro check 0 errors,
5,418 pages, 144,087 internal links clean, OG 0/650 missing, API 0 missing,
CI 26/26 smoke checks, and live ego-browser checks at mobile and desktop
widths. Manual Pages deploy per [docs/ops.md](docs/ops.md).

**2026-12-31 UTC · Evidence-led homepage rebuilt and deployed**
(`1dc326ea.civicord.pages.dev`, source commit `d3f25e9`). The front door now
opens with direct candidate/constituency search and a reviewed Georgia Gould
comparison validated against the committed evidence (`verifiedExhibit`);
ambiguous multi-election records no longer infer a seat or party from array
order. The homepage, `/uk` and methodology share tested audit denominators —
2,375 candidate records over 2,136 distinct addresses in 633 of 650 seats —
and distinguish redirects from responses. A new `/about` page and licensing
section explain stewardship, corrections and reuse without overstating
preservation or endorsement. Production verification: astro check 0 errors,
5,417 pages, 108,533 internal links clean, 24/24 smoke, a browser pass at
five widths and live checks across the homepage, records, hubs, APIs and
search index. Manual Pages deploy per [docs/ops.md](docs/ops.md).

**2026-12-30 UTC · Experience canon migration complete and deployed**
(`86c80889.civicord.pages.dev`). The Kenya page's design system is now the
app-wide standard ([docs/experience.md](docs/experience.md)): `/uk` rebuilt
as a hub board with linked hex-tap state, homepage audit anatomy slimmed to
a pointer, records gained the serif figure + per-entry provenance grammar,
and utilities aligned by species kicker. Manual Pages deploy per
[docs/ops.md](docs/ops.md); verified live on `/uk`, candidate and seat
records, `/browse`, `/watch`, `/morning`, `/kenya`.

**2026-12-15 UTC · Archil evidence-refresh agent built and full roster run completed.** For the Archil Holiday Hackathon, `scripts/archil/` now fans the committed UK roster across serverless Archil microVMs: 2,136 unique URLs (2,375 candidate rows) split into 72 host-aware shards, each fetched once through the existing robots-aware `recrawl-v1` protocol, with durable JSONL, normalized-text and digest artifacts on shared disk `dsk-00000000002bb44a`. The full run returned **72/72 shards, zero worker errors, 1,127 normalized bodies**; status counts were 1,127 live, 432 http_error, 338 dns_error, 105 connection_error, 69 timeout, 62 robot_denied, 3 other_error, with **598 candidate rows** changed against the prior published audit. This is operational refresh evidence, not a permanence or removal claim. Operating record and caveats: [docs/archil-holiday-hackathon.md](docs/archil-holiday-hackathon.md).

**2026-12-14 UTC · NLnet Restack application submitted — code `2027-01-1c5`.**
€23,400 over four work packages (vantage hardening, claim-flow
productionising, May-2027 locals exercise, France proof), filled from
[docs/nlnet-application.md](docs/nlnet-application.md) in ego-browser and
submitted by the applicant well ahead of the 3 Jan deadline. Campaign Lab's
support letter (agreed same day) to follow as a supplement if received — it
was never an eligibility requirement. Next: NLnet reviewer questions; the
May-2027 roster spike proceeds regardless.

**2026-12-14 UTC · Campaign Lab agreed both asks: NLnet support letter +
claim distribution — claim path made one-link simple in response.** The
follow-up (sent by text) got a same-day yes to a support letter for the
NLnet application (applicant stays Individual; ready-to-sign letter draft
in [docs/nlnet-application.md](docs/nlnet-application.md)) and a yes to
distributing "claim your record" to candidates/agents *if made easy +
intuitive* — so: claim button promoted to primary actions on every
candidate record, the form now opens with the 3 steps + "about two
minutes, no account" and a worked verification example, a new plain-English
**`/claim`** landing page (find your record → 3 steps → what happens next →
what it is not) gives partners one link to forward, and
[docs/claim-distribution.md](docs/claim-distribution.md) carries the
paste-ready text/email messages plus the promises distributors must not
make. Browser-verified; link check + 21/21 smoke green. Remaining outreach
sends: Democracy Club, UKWA, EDGI, mySociety.

**2026-12-14 UTC · NLnet Restack application drafted paste-ready; outreach
pack refreshed send-ready.** Against the live form (deadline 3 Jan 2027):
€23,400 over four work packages (vantage hardening, claim-flow
productionising, May-2027 live election exercise, France second-jurisdiction
proof), every field within the form's character limits, agent surfaces
deliberately absent from the pitch, and the European-dimension answer
corrected — a UK applicant satisfies it outright (UK is Horizon
Europe-eligible); France is strategy, not eligibility. AI disclosure drafted
(applicant must attach the real session log). Outreach: all four drafts
refreshed with current dataset facts, a Campaign Lab follow-up added (NLnet
support letter + claim-your-record distribution), and a send-sequence
checklist — sending remains the operator step. Drafts:
[docs/nlnet-application.md](docs/nlnet-application.md),
[docs/outreach.md](docs/outreach.md).

**2026-12-14 UTC · Roster digest (/steward) now hydrates from JSON — 2.95MB
→ 194KB HTML.** The digest is the steward persona's weekly worklist, but it
server-rendered every flagged row (~2,200 rows with per-row `data-*`) into
one 2.95MB page, and its CSV/copy exports read the DOM — so truncation was
never an option. Now the page SSRs the first 25 rows per group and hydrates
the full positional tuples from a new prerendered `/steward.json`
(`src/lib/steward-rows.ts` owns the wire order, unit-tested); exports read
the cached JSON and refuse with a connection message rather than ever
exporting a truncated list. Browser-verified (died 441 / disappeared 752
rows hydrated, follow states re-synced); link check + 21/21 smoke green.
Same change also verified the audit-anatomy bars already draw on scroll
(stale backlog item). Remaining §7 item: map SVG diet.

**2026-12-14 UTC · Anna rejected v0.3.x on product form; v0.4.0 workspace
redesign built.** Under Publishing Standards v1.0 (effective Dec 9) Anna
rejected Civicord for lacking standalone utility — an Ask-box surface over a
read-only record, with the watchlist Energy-gated behind `web.fetch` — not
for any bug. v0.4.0 inverts it: browse-first Tier-0 home (search/filter all
650 seats + outcome filters + worst-first strip + CSV export from the
bundled index), dossier actions (pin this record / export dossier),
tap-first Ask (AI chooser and live check demoted to Energy-labelled
opt-ins), and offline watchlist pinning (pasted text or bundled record —
no fetch), diff/snapshot viewer and pin/CSV exports. Index now carries
per-seat stats+outcomes from the same `seatAnswer` pass. 95 tests + 19
smoke green incl. a hostile-host Tier-0 proof (`anna/test/workspace.mjs`);
`validate --strict` + publish dry-run pass; listing captures regenerated.
Not yet pushed/cut for resubmission. Detail: [anna/README.md](anna/README.md).

**2026-12-11 UTC · Anna review round 1 answered — v0.3.3 fixes both blocking
checks.** The reviewer's two findings were real and both are ours. (1) Watchlist
pinned nothing because the fetch adapter read the host response under the wrong
key: production `web.fetch` returns `{pages:[{url, ok, final_url, title,
content, truncated, error}], quota_consumed}`; the app looked for `{results}`,
so every successful fetch looked empty and surfaced as "The page could not be
fetched". The local test fake encoded the same wrong guess, which is why 45
tests stayed green. v0.3.3 normalizes the real shape (tolerating older ones),
maps each per-page error to its own honest message with retry/open recovery,
pins Civicord's own record URLs from the bundled committed snapshot when the
live page cannot be read, and adds the reviewer's repro as tests. (2) Ask's
no-match path rendered the first 12 seats in index order under "Which seat did
you mean?" — the reviewer's synthetic query matched zero seats and then got
St Ives, Camborne and Redruth. v0.3.3 adds an explicit no-match state that
names the query, says what the ledger covers, offers browse / ask-again / pin
recovery, and lists no seat as a match. Verified in the local harness against
the production wire shape: Exeter pinned live (31 sentences), check-diff ran,
Example Domain failed with a specific DNS reason plus recovery, and the
reviewer's exact query rendered zero seats. 64 tests + 19 smoke green.

**2026-11-30 UTC · Campaign lens: every seat page now answers the campaigner's
question.** "What is the digital picture in this constituency?" — a new
section on all 650 `/constituencies/[slug]` pages: response classes broken
down **by party**, a worst-first watchlist of sites that are gone, erroring
or suspect (surname absent), the seat's biggest published-claim losses
(scored sentence diffs, same numbers the candidate records show), and a
one-line data exit (`curl` the seat JSON — free, no key). Copy stays
party-neutral: any campaign points it at any party, including their own.
Built for the Campaign Lab hack night; persona notes in
[docs/personas.md](docs/personas.md) §2b.

**2026-12-01 UTC · Anna review candidate re-pinned to v0.3.2 — watchlist shipped inside the review window.**
The personal civic watchlist (pin any public page, dated snapshots,
deterministic diffs, citation copy) is live in the review candidate, with
two fixes found by live verification on the production host: v0.3.1
repaired a corrupted merge in `bundle/app.js` (a stray `boot();` inside
`wire()` made startup recurse and duplicate the UI — now guarded by a
source-integrity smoke check), and v0.3.2 speaks the real SDK v0.13.0
`web.fetch({urls: [...]})` wire contract, with the host's consent-card and
quota refusals surfaced as their own honest status lines. Verified live:
install → dock → clean boot → watchlist door → pin wire call → honest
refusal (this account's service quota is exhausted on the free tier, so
nothing was stored — correct behaviour). 45 tests + 16 smoke green.
Verification record: [docs/anna-watchlist.md](docs/anna-watchlist.md).

**2026-11-30 UTC · Anna app submitted for review (v0.2.0, `pending_review`).**
Listing live (app_id 1104, category `data`, logo + screenshots + honest
copy), the fresh-install Cloud Agent check passed on the real host — one
in-app ask routed Clacton and rendered the committed record with all its
limits — and the review round is spent on the mention-first build plus the
labeled AI live check. Feedback arrives by email within days; rejection is
recoverable. Submission details: [anna/README.md](anna/README.md).

**2026-11-30 UTC · Anna app rebuilt mention-first after deep ecosystem research.**
The Anna platform treats apps as capabilities the assistant summons, not
destinations — so the Civicord app now renders a record directly from an
`open_app_view` payload that names a seat (deterministic, zero model calls),
keeps the ask-box flow for free-text questions, and adds a labeled
**AI live check** (host agent session fetching the recorded campaign sites
right now) whose output is never saved — the committed snapshot stays the
only citable answer. The research doc covers the platform mechanics, the
published review criteria, the store's civic-app white space (zero
competitors), and the Founding Builder Program economics (Tier E 200 MAU =
$50/mo, portfolio-level, window to March 31 2027):
[docs/anna-ecosystem.md](docs/anna-ecosystem.md). 29 tests + smoke,
`validate --strict` pass; submission still gated on the topic 594 answer.

**2026-11-30 UTC · Take-the-pen finish: the acceptance flow is closed.** A claim
or correction no longer dead-ends at "queued for review": the candidate record
page now fetches that record's queue rows and decisions live and renders them
as plain text ("awaiting review (received …)", "Claim accepted …", "Correction
accepted — applied by a maintainer in the next publish cycle", "reviewed and
rejected"), with `GET /api/corrections/decisions?personId=` as the per-record
filter in both the Pages worker and the dev server. `/review` states the
maintainer next steps, including the ENSv2 delegate grant path
(`scripts/publish/grant.py`, namespace-scoped key caveat unchanged). Design,
abuse model and storage notes in [docs/claim-flow.md](docs/claim-flow.md).

**2026-11-26 UTC · X Layer DeWEB mirror published, verified and linked.** A bounded
seven-candidate Holborn and St Pancras evidence bundle is live as a versioned
publication mirror at `tape://20.2.272.tape` /
<https://20-2-272.tapekit.org/>. Direct-chain verification passed for all seven
frozen files at pinned block `76865195`; the canonical Civicord record and its
methodology are unchanged. Public verification guide:
[docs/deweb-mirror.md](docs/deweb-mirror.md); operator runbook:
[docs/tapeout-operations.md](docs/tapeout-operations.md). The canonical cohort
page now publicly links to the mirror, verification guide and manifest hash.
The canonical site has also been redeployed (`b20692a7`) with the evidence-led
UX redesign: audit anatomy and research context on the homepage, constituency
evidence dossiers, candidate address autopsies and a compressed TapeOut
verification sequence.

**2026-11-16 · Two-stage audit lands; review queue gains decisions.** `civicord
audit --status <class>` re-checks filtered rows (residential vantage for
`inconclusive_blocked`) and merges back into the snapshot — the vantage fix is
now code, not runbook. The claim flow gains maintainer decisions:
`POST /api/corrections/decide` (token-gated) writes a public decisions log;
`/review` is actionable. Opportunity stack re-ranked in
[docs/plan.md](docs/plan.md): outreach + take-the-pen + vantage + NLnet OIS
(3 Jan) ahead of hackathons.

**2026-10-22 · Exhibit-led homepage.** The door page leads with a sourced
before/after exhibit (fate-aware `pickLeadWalkback` prefers structural
disappearances — pledges that now resolve to a default server page over
sentence-level churn), and the artifacts lost in the persona reshuffle are
back: hero search, scale stats + decay line, persona doors, good-strip, and
the halftone hex as a static thumb on the UK region card (`HexThumb`, sharing
`lib/hex-style` with the interactive map). The invariants live in
[docs/personas.md](docs/personas.md) §Homepage contract.

**2026-09-21 · Persona-shaped product.** Stakeholder feedback said the UI
exposed the system's internal model, not users' tasks. [docs/personas.md](docs/personas.md)
is now the north star: **roster stewards** get a digest-style `/steward`
(action-needed groups, worst-first, CSV export, ledger deep links);
journalists get `/journalists` (change feed as tip line); the homepage
routes by persona door and the on-chain/agent surfaces stay reachable but
demoted. Candidate claim flow ("take the pen") = unblocked keystone bet (ownership: us +
candidates, per Campaign Lab 2026-09-21; re-scrape and cadence also ours).

**2026-09-13 · Visitor-facing polish for ETHGlobal submission.** Precise
language throughout: `live` is an HTTP-response class, not content survival;
redirects overlap outcomes; surname matching is a heuristic. Guided homepage
paths (citizen / researcher / judge), **Copy citation** on every candidate
record, `#evidence` / `#verification` / `#agent-view` deep links, results-first
`/browse` (map collapsed below the table). Live demo path:
`/candidates/5693` → View evidence → Verify this record → Query The Graph.
Sepolia scope stated plainly: URL/status/name on-chain, full content not stored
(see [methodology](frontend/src/pages/methodology.astro) §4).

**2026-09-12 · Change feed + Wayback significance spike.** Product north star:
a **citable change feed** ([docs/change-feed.md](docs/change-feed.md)).
Audit-derived signals (`gone` / `repurposed_suspect` / `redirected` /
`still_attested`) on records + browse `?change=`. Wayback CDX spike (**174**
scored / **287** scrapeable with-pages targets) → `content_diffs.json`, candidate
**Content chronology**, browse `?sig=` ([docs/wayback-spike.md](docs/wayback-spike.md)).
Survival register (ENS + ledger + Graph) remains the spine. Full-corpus diffs +
policy taxonomy still open.

**2026-09-11 · Phase 0 + map + seat context + gateway LIVE (3,031 html + 652 json + 650 deeds).** Liveness audit of all 2,375 scraped candidate
websites: **64% responded successfully ~17 months after the scrape** — 363 domains gone
entirely, 372 serving HTTP errors, 659 URLs redirect elsewhere ([docs/phase0-findings.md](docs/phase0-findings.md)). Homepage is narrative-only with cohort cards and hero search →
`/browse` (paginated ledger, 50/page, deep-linkable filters); the 2,375-row wall is gone. Disclosure stack:
`summary → cohort → filtered ledger → record → archived pages`. Cartography research (Parallel Search API, 22 sources) in [docs/cartography.md](docs/cartography.md) — now **shipped**: halftone hex (Automatic Knowledge v5, 435 KB, OGL) on `/` and `/browse` (650 hexes, colour + dot-size double-encoded), 650 `/constituencies/[slug]` pages, ledger↔map sync via `?constituency`, and candidate→seat linkage on 1,607 records (hex thumb + `n of m live` + deep links to seat + filtered ledger). **Gateway LIVE** ([gateway/recipe.md](gateway/recipe.md), `openapi.yaml`) — `https://civicord-aieyq.bazgateway.com` (handle, also `3se6sbx…bazgateway.com`, `MCP Live · 5 tools` at `/mcp`, Marketplace *Pending verification* `/services/3se6sbxfgjfh3fw4gjpytkcroa`, upstream `civicord.pages.dev`, payout `0x96F3…7446`): static `GET /api/constituencies[/{slug}]` + `/api/summary` + 650 stipple deeds `GET /og/constituencies/{slug}.svg` (1200×630) with `og:image` on every seat page — the `?constituency=` query is Bazantic's pay-per-seat unit (`100`/`200` mcents, humans browse free at `civicord.pages.dev`). Build: `3031` html pages + `652` API json + `650` deeds, no backend, no Maps API. What's next: [docs/plan.md](docs/plan.md).

### Region model (added 2026-09-11)

The unit of the project is a **jurisdiction** — any electoral area a candidate
stands in (a UK constituency today; a French circonscription or a US district
would work identically). The landing page, the map and the data model are built
around that abstraction; `Civicord` is the protocol, `UK 2024–25` is deployment #1.

Nothing was renamed for the hackathon: `/constituencies/[slug]`,
`/api/constituencies[/{slug}]` and the Bazantic pay-per-seat `?constituency=`
unit are the **live contract, unchanged**. `constituency` is simply the current
name of a jurisdiction instance. Adding a region needs three inputs — a public
roster, a crawl, and the same record store — and is discussed on the landing
page under *“Built for one election. Designed for any.”*

Kenya is the second region (deployment #2, `/kenya`): a smaller shape —
a register of confirmed campaign-site addresses for the declared 2027
presidential aspirants, dated homepage copies, and an
in-page hostname check. Its seed (`frontend/src/data/kenya-seed.json`) and
capture output (`frontend/src/data/kenya-captures.json`) are the two inputs;
the pipeline lives in `src/civicord/kenya_capture.py`. Methodology: `/methodology#kenya`.

## Development

```bash
git clone https://github.com/sneldao/civicord.git && cd civicord
cp .env.example .env     # keys never committed; gitleaks runs in pre-commit
pre-commit install       # secrets scanning + ruff lint/format

# Pipeline (Python)
python -m venv .venv && source .venv/bin/activate
pip install -e '.[dev]'
civicord download --full          # Campaign Lab scrape → data/raw/
civicord ingest                   # → data/out/{candidacies,websites,pages}.csv
civicord audit --content-check    # liveness pass → data/out/audit_liveness.csv
civicord recrawl                   # second corpus: GET bodies → data/out/recrawl_<YYYYMMDD>/ (normalized text + manifest; robots-aware, resumable)
civicord claimdiff                 # claim-level diff: April sentences vs recrawl bodies → data/out/claimdiff_<YYYYMMDD>/ + claim_diffs.json (deleted/added candidates + topic tags)
civicord changes                  # change signals → data/out/changes_v0.csv
civicord wayback-spike --limit 310 # Phase 1 CDX+id_ sample → data/out/wayback_spike/
civicord diff-spike               # normalize extracts + significance (offline)
civicord report                   # → data/out/audit_report.md
pytest
# Kenya 2027 (region #2): fetch confirmed homepages
#   → frontend/src/data/kenya-captures.json
# (append-only history; raw copies stay local under data/kenya/)
python -m civicord.kenya_capture

# Kenya county map data (IEBC 34C, Dec 2026 register, April 2026 drive,
# 2019 census, geoBoundaries) → frontend/src/data/kenya-counties.json
uv run --with pdfplumber --with pyreadr --with pandas \
    python -m civicord.kenya_counties

# Frontend (Astro 7, fully static — reads pipeline CSVs at build time)
cd frontend && npm install && npm run dev

# MCP server (self-hosted agent surface, Streamable HTTP, MCP 2025-11-25)
cd mcp && npm install && npm start   # http://127.0.0.1:8787/mcp
npm run check                        # contract checks against the running server
```

### Archil evidence refresh

The `scripts/archil/` worker fans the committed candidate roster out across
serverless Archil microVMs, stores durable evidence artifacts on an Archil disk,
and merges a steward digest. It reuses `civicord.recrawl`: robots.txt is
respected, duplicate URLs shared by several candidates are fetched once, hosts
are kept inside one shard, and normalized text is stored instead of raw HTML.

```bash
npm install                          # installs the pinned `disk` SDK
# ARCHIL_API_KEY and ARCHIL_REGION belong in .env — never commit them
node --test scripts/archil/test-refresh-lib.mjs
node scripts/archil/run-refresh.mjs --limit 12 --shards 2 --parallel 2   # bounded proof
node scripts/archil/run-refresh.mjs --shards 72 --parallel 12            # full roster
```

Each run writes `evidence-refresh.jsonl`, `summary.json`, and
`steward-digest.md` both to the Archil disk under `civicord-refresh/<run-id>/`
and locally under `data/out/archil_refresh_<run-id>/` (gitignored). The Archil
hackathon operating record is [docs/archil-holiday-hackathon.md](docs/archil-holiday-hackathon.md).
Demo video (unlisted): [Civicord × Archil evidence refresh](https://youtu.be/zQ9zKHrj-Zc).
Entry post: [X submission](https://x.com/thisyearnofear/status/2132707119577313620).

The frontend works out of the box on a fresh clone: a prebuilt
`frontend/src/data/candidates.json` snapshot is committed and used whenever
`data/out/*.csv` is absent. Run the pipeline first if you want the frontend
rebuilt from your own audit outputs.

Deployed via Cloudflare Pages (https://civicord.pages.dev); see
[docs/ops.md](docs/ops.md) for the deploy/data-refresh runbook.

## Documentation

| Doc | Purpose |
| --- | --- |
| [docs/README.md](docs/README.md) | **Docs index**: canonical vs archive — start there |
| [docs/experience.md](docs/experience.md) | **Experience canon**: surface species (hub/record/utility), composition principles, shared kit, honesty invariants, migration ledger |
| [docs/personas.md](docs/personas.md) | **North star**: who actually uses this, their cadence and jobs; roadmap re-derived from it |
| [docs/stakeholder-usability.md](docs/stakeholder-usability.md) | Stakeholder usability: one idea per door, per-persona barriers/fixes, homepage contract audit |
| [docs/persona-recipes.md](docs/persona-recipes.md) | Copy-paste recipes: public 30s, journalist 60s, website steward 2min, candidate 2min, researcher bulk |
| [docs/ux-review.md](docs/ux-review.md) | Holistic UX review: all 19 routes + 17 components, phased plan tracker (Phases 1–3 done 2026-11-30) |
| [docs/cadence.md](docs/cadence.md) | Refresh loop: monthly audit, quarterly re-crawl, election overrides |
| [docs/claim-flow.md](docs/claim-flow.md) | Take-the-pen design: candidate claim flow, abuse model, MVP scope |
| [docs/claim-distribution.md](docs/claim-distribution.md) | Partner pack for distributing "claim your record" — forwardable copy + distributor guardrails |
| [docs/campaign-lab-demo.md](docs/campaign-lab-demo.md) | Campaign Lab demo runbook — 15-min timed script from exhibit to leverage surfaces, with anticipated Q&A |
| [docs/plan.md](docs/plan.md) | Delivery plan, current sprint, risks & blockers |
| [docs/ops.md](docs/ops.md) | Internal runbook: Cloudflare accounts, deploys, data snapshots, gotchas |
| [docs/architecture.md](docs/architecture.md) | System design, data model, data sources, pipeline, map layer |
| [docs/cartography.md](docs/cartography.md) | **New** — halftone hex + pointillist map UX, hex comparison, visual-encoding & a11y methods (Parallel research, 22 sources) |
| [gateway/recipe.md](gateway/recipe.md) + [`frontend/public/openapi.yaml`](frontend/public/openapi.yaml) | Bazantic Recipe + OpenAPI — the agent gateway (pay-per-`?constituency=` query, x402/MPP) |
| [`/api/constituencies/{slug}.json`](frontend/src/pages/api/constituencies/[slug].json.ts) · [`/api/summary.json`](frontend/src/pages/api/summary.json.ts) | Static jurisdiction API (metered by Bazantic, free on the site) |
| [`/og/constituencies/{slug}.svg`](frontend/scripts/build-og.mjs) | 650 stipple-deed share cards (1200×630 SVG from one template) |
| [skills/civicord-graph/SKILL.md](skills/civicord-graph/SKILL.md) | Agent skill — live Subgraph Studio queries + ledger join |
| [mcp/README.md](mcp/README.md) | Self-hosted MCP server — the ledger over Streamable HTTP (MCP 2025-11-25), read-only, answering in the site's own caveat wording |
| [docs/phase0-findings.md](docs/phase0-findings.md) | Phase 0 liveness-audit baseline (64% live) |
| [docs/change-feed.md](docs/change-feed.md) | North star: change signals v0 + content chronology roadmap |
| [docs/wayback-spike.md](docs/wayback-spike.md) | Wayback CDX spike findings + significance classes |
| [docs/significance-labelling.md](docs/significance-labelling.md) | The "politically relevant vs arbitrary" calibration: ten-record instrument + why our signals are a precision problem |
| [docs/outreach.md](docs/outreach.md) | Partner strategy and draft outreach emails |
| [docs/hackathons.md](docs/hackathons.md) | Entries and grants we're eligible for, with quoted rule text and current priority |
| [docs/archil-holiday-hackathon.md](docs/archil-holiday-hackathon.md) | Archil evidence-refresh sprint — decision record, abort gates, crawl etiquette, proof status and submission checklist |
| [docs/nlnet-ois.md](docs/nlnet-ois.md) · [docs/nlnet-application.md](docs/nlnet-application.md) | NLnet Restack — eligibility analysis + paste-ready application (€23,400, deadline 3 Jan 2027) with operator submission runbook |
| [docs/zapier-build-week.md](docs/zapier-build-week.md) | Zero-cost Zapier Build Week prototype rail for the journalist digest; limits and handoff criteria |
| [docs/tapeout-accelerate.md](docs/tapeout-accelerate.md) | X Layer TapeOut/DeWEB mirror strategy and live publication evidence — constraints, cohort, transactions, verification model and stop rule |
| [docs/tapeout-submission.md](docs/tapeout-submission.md) | Paste-ready TapeOut submission evidence pack — links, chain identifiers, transactions, verification commands and remaining gates |
| [docs/deweb-mirror.md](docs/deweb-mirror.md) | **External** public verification guide for the Holborn DeWEB mirror — links, citation format, verification commands and trust limits |
| [docs/tapeout-operations.md](docs/tapeout-operations.md) | **Internal** TapeOut operations runbook — environment variables, signing rules, update policy, deployment status and submission gates |
| [docs/demo-script-mcp.md](docs/demo-script-mcp.md) | Shot list, narration and rebuild recipe for the MCP entry video (a HyperFrames composition under `data/film/mcp-entry/`), with the rule text it is answering; the cards it replaced are [demo-cards.html](docs/demo-cards.html) |
| [docs/amazon-submission.md](docs/amazon-submission.md) | Historical Amazon Devpost submission text, incl. the before/after-window split and data-authorisation statement |
| [docs/amazon-feedback.md](docs/amazon-feedback.md) | Per-tool product feedback required by that form |
| [docs/hackernoon-decentralize-ai.md](docs/hackernoon-decentralize-ai.md) | Draft technical write-up of the precision measurements, for the Decentralize AI entry |
| [RESEARCH.md](RESEARCH.md) | Adjacent projects, validated gaps, prior art |

## Continuity (ETHGlobal / The Graph)

Civicord predates the AI×Graph deepening. **Pre-existing:** ENSv2 registry, static audit ledger, Subgraph Studio deploy, Bazantic x402 gateway. **During Continuity work:** live Studio consumption in WebMCP (`compare_onchain_to_ledger`), same-origin `/api/graph` proxy, AgentView “Query The Graph”, `skills/civicord-graph/SKILL.md`, and subgraph **v0.0.5** (re-sourced to the dedicated ETHOnline ENSv2 deployment; `Linked`/`TextUpdated` join via `RecordToCandidate`). Demo checklist: [docs/demo-checklist.md](docs/demo-checklist.md).

## AI-assisted development

Development is human-directed with AI coding assistance — Qoder, Devin, Claude,
Codex and Cursor, used across the pipeline, the frontend, the MCP server, the
demo composition and the docs. Three commits carry a `Cursor Agent` author and
one branch carries its name; everything else is committed under the maintainer's
own account, including work those tools contributed to, so the log is not a
count of who wrote what. Architecture, data and design decisions, and project
direction are human calls. Noted for transparency per hackathon rules.

## License

Code: [AGPL-3.0](LICENSE) (aligning with Democracy Club's approach).
Datasets: CC-BY for Civicord-derived outputs; Campaign Lab April 2025 scrape
text reusable with credit (CC-BY) — agreed 2026-09-12.- 2026-10-22 (ops): CI audit proved its own vantage — 374 "dead" sites,
  330 still answer 200 from residential (~88% bot-block artifact). Audit
  now classes 403/429 as `inconclusive_blocked`, sends a browser UA, and
  takes `CIVICORD_PROXY` (Bright Data ready). Published snapshot = verified
  September baseline. See docs/ops.md.
