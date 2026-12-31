# Personas — who Civicord is for

North star: Civicord is shaped by the people who would use it repeatedly,
not by the system's internal model. Every surface should answer one of their
questions before it explains itself. The wedge is adoption by
Campaign-Lab-class stewards — orgs that maintain rosters of candidate
websites and need the record to keep itself honest.

Each persona below lists their cadence, the job they're doing, what we ship
for them, and current status. Roadmap work is re-derived from this page.

## 1. Roster stewards (election-transparency staff)

**Cadence:** weekly. **Status: shipped — `/steward`, presented publicly as website monitoring** (action-needed groups worst-first, CSV export; JSON-hydrated since 2026-12-14, 194KB HTML).

They look after a roster of hundreds of candidate websites (Candidate
Central, party digital teams-in-trust, fact-checking desks). Their job is
not to browse a ledger; it is to notice what changed and act: nudge a
candidate, fix a record, flag an unreachable site. They should barely have to visit
the site — the digest groups records by *action needed*, worst-first, with
per-group CSV export and deep links into the filtered archive. The experience
is "here's your week's work," not "here's our data model." The next operational
layer is Steward Desk/Watchroom: shared triage memory, dispositions and
follow-ups over the same public evidence, planned in
[steward-desk.md](steward-desk.md).

## 2. Candidates and their agents

**Cadence:** episodic (when something is wrong with their own record).
**Status: unblocked keystone bet (2026-09-21).**

The only persona with a personal, selfish reason to return: "that's my
page, it moved." Campaign Lab confirmed candidate updates are ours and the
candidates' to design — no external owner to wait for. A claim-and-update
flow — Google-Business-Profile style, *take the pen*, chain invisible — is
the mechanism that keeps the whole record fresh for every other persona.

The only persona with a personal, selfish reason to return: "that's my
page, it moved." A claim-and-update flow — Google-Business-Profile style,
*take the pen*, chain invisible — is the mechanism that keeps the whole
record fresh for every other persona. The on-chain permission layer
(ENSv2 Permissioned Resolver, delegate writes) exists precisely to hand a
candidate or their agent write authority over one record without
controlling the namespace; we sell the outcome, not the mechanism. Next step:
design the flow against the brief's tool, with Campaign Lab as distribution
to candidates.

**Update (2026-11-30): the acceptance flow is live** — see
[claim-flow.md](claim-flow.md). The candidate record shows its own review
status (queued / accepted / rejected, plain text), decisions are a public
log with a per-record filter, and `/review` states the maintainer next
steps including the ENSv2 delegate grant path.

**Update (2026-12-31): audience separation is explicit.** `/claim` remains
the candidate/agent ownership path. `/correct` is the public correction
orientation for any reader; `/review` leads with public queue transparency
and keeps maintainer sign-in collapsed. Candidate records now place evidence
and correction/claim actions before operational diagnostics.

## 2b. Campaigners and agents (new, 2026-11-30)

**Cadence:** during a campaign. **Status: building — the campaign lens on
every seat page.**

Campaign Lab's core community: organizers and agents running digital
campaigns in a seat. Their question: "what is the digital picture in this
constituency?" The **campaign lens** section on every
`/constituencies/[slug]` page answers it without any framing translation:
party-by-party response classes, a worst-first "unreachable or needing
review" watchlist, the biggest published-claim losses (scored sentence diffs,
`deleted_count` — the same number the record page shows), and a one-line
data exit (`curl` the seat JSON, filtered archive, per-candidate JSON).
Copy is party-neutral on purpose: any campaign points it at any party,
including their own — the platform stays a public good, the use is theirs.

## 3. Journalists

**Cadence:** sporadic, news-driven. **Status: orienting — `/journalists`.**

The change feed is a tip line: which losing candidates' sites now serve
gambling ads, which domains were put up for sale, which seat has lost every
candidate site since 2024. They need the story surfaced fast and citations
they can stand behind — every record already carries a Copy citation, and
filtered archive views carry a copyable permalink. The orientation page
frames the three pre-filtered leads and the worked examples. In the
operational plan they consume triaged evidence leads and exhibit candidates,
not the raw steward queue: [steward-desk.md](steward-desk.md).

## 4. Researchers and archivists

**Cadence:** quarterly. **Status: served.**

They want longitudinal data with stable IDs and honest methodology — the
record pages, citations, `?change=`/`?sig=` filters, bulk CSVs, and the
CC-BY dataset already fit. No new surface this pass; keep IDs stable forever
and keep labels precise (`live` is an HTTP-response class, not content
survival).

## 5. Parties and campaign HQ

**Cadence:** continuous. **Status: noted, not built.**

The stickiest potential users — monitoring their own candidates' sites
before opponents find the dead ones. Building a party-branded self-serve
view pressures the neutrality framing ("an auditable public record"), so
any work here must keep the public record identical to what parties see;
parties would get convenience, not privilege.

## 6. AI agents

**Cadence:** every query, eventually. **Status: keep, don't build for yet.**

The MCP/WebMCP tools, Bazantic x402 gateway and Graph subgraph are live.
Demand is real but unproven; they stay reachable (Agent view, the gateway's `/mcp`)
without being homepage-primary.

## 7. Kenyan voters (2026-12-29)

**Cadence:** around news and money requests until August 2027. **Status: first
version, `/kenya`.**

The job: check whether a campaign link is real before trusting it, and see
what campaign websites actually published — the confirmed-address register
and dated homepage copies. No user validation yet; the address check
compares hostnames only and the register is a first pass, not a candidate list.

## Homepage contract

The homepage is a routing layer, not a brochure: its only job is to get each
persona one click into the depth ladder (`/` → orientation → exploration →
a record). It drifts easily — between Sept and Oct 2026 it shed the search
box, the scale stats, the persona doors and every data-encoded visual,
becoming a bare quote card. Guard against that: the page must always carry

- **One sourced exhibit.** A real stored change (April site-wide text vs. the
  later homepage fetch), held in `reviewedExhibit` and admitted by
  `verifiedExhibit` only when the committed diffs and roster still match every
  reviewed field — person, URL, seat, party, dates and both exact excerpts.
  Any drift renders a neutral archive link, never an unverified quote. Never
  pick a party or seat by array order; never synthesise wording.
- **The core action in the hero.** A labelled search form beside the
  headline — candidate or constituency, with accessible combobox suggestions
  (arrows, Enter, Escape) layered on a standard GET to `/browse`; exact seat
  names open the seat, everything else filters the archive.
- **Scale as credibility.** Candidate records, distinct web addresses and
  constituencies with records under the dated audit line, plus the
  unreachable-address caveat in the same breath.
- **One data-encoded visual artifact.** The halftone hex (`HexThumb` on the
  UK collection card) is the signature; every persona-free space should still
  show the data, not decoration.
- **Task routing.** Four numbered task rows — find a candidate, investigate
  changes, explore the data, review or correct a record — above the
  collections pitch. Collections stay last.
- **The trust line.** "We document what changed. We don't assume why." —
  with sources, corrections, stewardship and reuse one click away.

Every path on the page should terminate at a record, and every record offers
the three exits: trust it (evidence + verification), take it (citation,
permalinked filters), fix it (propose a correction).

## Continuity principle

Value here compounds with time. One audit is a curiosity; twelve audits
across two election cycles would be the only longitudinal record of
campaign-web decay that exists anywhere. The moat is continuity: keep the
re-audit pipeline running at near-zero cost (static build + CSVs can
survive on nothing), keep IDs stable forever, and never break a citation.
Replication or verifiable mirrors can help readers survive the loss of any
one host, but mirror locations are resolution surfaces, not new units of truth:
every citation must continue to identify the stable record, its methodology,
version and caveats independent of where the bytes are served.

## Governance (open question)

Who operates this in 2029? If the answer is "the authors, forever," it is a
hobby. Campaign Lab confirmed (2026-09-21) they are a potential institutional
home and/or distribution channel — the sustainable shape is them (or a body
like them: Democracy Club, a university, an electoral-reform body) adopting
it as infrastructure they publish their name to — which is why the steward
path leads the roadmap and the on-chain layer is presented as verifiability,
not ideology. Re-scrape ownership and cadence are already ours; custodianship
is the remaining question.
