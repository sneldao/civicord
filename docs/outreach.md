# Outreach Strategy & Draft Emails

Partnership-first: the research (see [../RESEARCH.md](../RESEARCH.md)) shows the
data layer already exists — civicord's value comes from joining it. These
conversations should happen **before** scaling full-corpus diffs. Change signals
v0 (audit-derived gone / repurpose / redirect classes) and a Wayback
significance spike (~112 scored persons → browse `?sig=`) already shipped —
see [change-feed.md](change-feed.md) and [wayback-spike.md](wayback-spike.md).
Full-corpus publication is unblocked on Campaign Lab’s side: they agreed
(2026-09-12) that we may publicly reuse and redistribute the extracted page
text with credit (CC-BY). Keep attribution on any bulk text/diff release.

## The exhibit pitch (2026-10-22)

The homepage now leads with a sourced before/after exhibit — a real deleted
pledge against what the site serves today (current pick: a Labour &
Co-operative candidate's "If elected today, I will…" list whose domain now
returns a default server page). For journalists and partners this is the
two-line demo: open the homepage, click "Open this record", land on the
citable before/after. Use it in outreach instead of describing the dataset in
the abstract — the artifact is the argument.

## Priority order

0. **Campaign Lab (follow-up)** — existing relationship: NLnet support +
   "claim your record" distribution (draft below, added 2026-12-14)
1. **Democracy Club** — IDs, distribution, possible institutional home
2. **UK Web Archive / British Library** — 2024 collection access + seed nominations
3. **EDGI** — reuse of web-monitoring components
4. **mySociety** — patterns, audience, possible integration surface

**Status 2026-12-14: drafts refreshed and send-ready; none sent yet.**
What changed since the November drafts: the dataset is published and
audited (2,375 candidate websites, 650 constituencies, September 2026:
64% responding ~17 months after the scrape, with the vantage-bias finding
documented); the roster-steward digest (`/steward`) and the candidate
claim/correction flow are live; and an NLnet Restack application is in
preparation (deadline 3 Jan 2027, [nlnet-application.md](nlnet-application.md))
whose sustainability answer names an institutional home — so these sends
now also serve the application. The YNR-URL question in the Democracy
Club draft matters twice over: the May 2027 local-election spike
(cadence.md §May 2027) depends on the answer.

**Send sequence (operator checklist):**

- [ ] Copy each blockquote draft verbatim; personalise `[name]` only
      (and one specific line if you have one); attach/link the homepage
      exhibit (one click from the demo record). The blockquotes below are
      the final send copy — no further drafting needed.
- [x] Send Campaign Lab follow-up first (warm relationship; NLnet letter
      decision gates the application form's applicant-type answer).
      **Sent 2026-12-14 by text; replied same day** — see Log. Remaining:
      Democracy Club, UKWA, EDGI, mySociety.
- [ ] Then Democracy Club, UKWA, EDGI, mySociety — roughly one per day,
      not a same-day blast.
- [ ] Log every send + reply in the Log table below the same day.
- [ ] One polite bump after 14 days if no reply; then leave it. Record
      the outcome either way — silence is data for the NLnet
      sustainability paragraph.

## Draft: Campaign Lab — follow-up (added 2026-12-14)

> Subject: Civicord update — NLnet application + claiming the record
>
> Hi [name],
>
> A short update since we last spoke, and two asks.
>
> Civicord is now published end-to-end on your April 2025 scrape (reused
> with credit, CC-BY as agreed): all 2,375 candidate websites re-audited
> in September 2026 — 64% still responding, 441 gone, hundreds redirected —
> with a public ledger keyed on Democracy Club person IDs, a steward
> digest for roster care, and a live claim/correction flow so candidates
> and their agents can update their own record. The homepage leads with a
> sourced before/after example if you want the 30-second demo:
> https://civicord.pages.dev
>
> We're preparing an NLnet Restack application (deadline 3 January) to
> fund the unglamorous continuity work: hardening the audit vantage (we
> found 88% of "dead" sites were bot-blocking, not dead), productionising
> the claim flow, and running the pipeline live through the May 2027
> local elections. Two asks:
> 1. Would Campaign Lab be willing to provide a short letter of support
>    for the application — e.g. confirming the upstream scrape, the
>    CC-BY reuse, and your interest in the dataset as a distribution
>    channel? (A letter, not applicant status, unless you'd prefer the
>    latter — we're happy to discuss.)
> 2. Would you help distribute the "claim your record" path to
>    candidates/agents in your network? It's the mechanism that keeps
>    the record fresh for everyone else.
>
> Happy to walk through the current build on a call. Thank you again for
> the scrape and for the September conversation — it set the direction.

## Draft: Democracy Club

> Subject: Candidate website tracker — reusing your data, seeking your input
>
> Hi [name],
>
> We're building Civicord, an open project that turns one-off candidate website
> snapshots into a longitudinal dataset — tracking which sites stay live, what
> changes, and which claims get quietly deleted after elections. It builds on
> Campaign Lab's April 2025 candidate website scrape, and everything is keyed
> on your person IDs. The September 2026 re-audit is published (2,375
> candidate websites, 650 constituencies) at https://civicord.pages.dev —
> the homepage's lead exhibit is a good 30-second demo.
>
> We'd like to join against the YNR exports. Longer-term, we think a
> "website status + change feed" could be a natural extension of the
> Candidates database itself, and we're actively looking for an
> institutional home for the dataset as it matures (an NLnet application
> to fund the next phase is in preparation).
>
> Three questions:
> 1. Is this something Democracy Club would be interested in as a partner or
>    eventual home for the dataset?
> 2. Does the YNR API reliably expose candidate website/homepage URLs today?
> 3. For the May 2027 local elections we're planning a live run — how
>    complete are person IDs and website URLs for local candidates,
>    especially independents?
>
> Happy to share our research and architecture docs. Would a 30-minute call work?

## Draft: UK Web Archive (British Library)

> Subject: Candidate website tracking — 2024 GE collection access + future collaboration
>
> Hi [name],
>
> We're building Civicord, an open longitudinal tracker of UK candidate and MP
> websites, building on Campaign Lab's 2025 scrape. The published dataset
> (2,375 candidates re-audited September 2026, derived text/diffs only —
> no raw captures republished) is at https://civicord.pages.dev. We saw
> your election web archiving work (2017, 2019) and have two questions:
> 1. Does the UKWA hold a 2024 general election collection including candidate
>    websites, and what is the access model under the Legal Deposit regulations?
> 2. Would the UKWA be interested in civicord acting as a seed nominator for
>    candidate websites at future elections, in the spirit of the US End of Term
>    Web Archive's nomination model?
>
> We'd also welcome a conversation about making any restricted archived
> candidate-site content more accessible to researchers via derived,
> publicly-shareable datasets (text/diffs rather than raw captures).

## Draft: EDGI

> Subject: Reusing web-monitoring for UK candidate websites
>
> Hi [name],
>
> We're building Civicord — a longitudinal tracker of UK political candidate
> websites (change logs, deleted claims, message shifts), building on Campaign
> Lab's scrape; the first full re-audit (2,375 sites, September 2026) is
> published at https://civicord.pages.dev, including a measured warning
> about vantage bias (88% of one vantage's "dead" sites answered from a
> residential connection). EDGI's web-monitoring project is the closest
> prior art we've found, and we'd rather build on your architecture than
> reinvent it.
>
> Questions:
> 1. Is web-monitoring active/maintained, and is any of it reusable for a UK
>    candidate-site context?
> 2. Would you be open to a short call about your version/diff data model and
>    what you'd do differently today?
>
> We're happy to contribute learnings (and code) upstream.

## Draft: mySociety

> Subject: Tracking candidate/MP websites over time — overlap with your work?
>
> Hi [name],
>
> We're building Civicord, an open longitudinal tracker of UK candidate and
> representative websites — snapshot diffs, deleted claims, messaging shifts
> across the candidate→MP boundary. It complements TheyWorkForYou's activity
> record rather than duplicating it. Live today: the full 2024-candidate
> ledger (2,375 sites re-audited September 2026), a roster-steward digest
> grouped by action needed, and per-record citations at
> https://civicord.pages.dev.
>
> We wanted to check: (1) has mySociety explored website monitoring for MPs, or
> does anything in your portfolio overlap? (2) any interest in sharing patterns,
> or integrating a change feed into MP profile pages down the line?

## Log

| Date | Org | Contact | Outcome |
| --- | --- | --- | --- |
| 2026-09-07 | Campaign Lab | In-person visit | Scrape license + metadata questions raised |
| 2026-09-12 | Campaign Lab | Message | Agreed: public reuse/redistribute extracted page text with credit (CC-BY) |
| 2026-09-21 | Campaign Lab | Conversation | **Position clarified:** no re-scrape from their side — this project was commissioned to take that on. Re-scrape ownership *and* cadence are ours to decide (last scrape April 2025). Roster stewardship is up for grabs. Candidate updates are ours + the candidates'. Workflow: open-minded, they want our best attempt at a tool they can leverage. Snapshot comparability protocol is ours to define since we run the crawls. Confirmed potential institutional home and/or distribution channel. |
| 2026-12-14 | Campaign Lab, Democracy Club, UKWA, EDGI, mySociety | — | Drafts refreshed (current dataset facts, NLnet tie-in, Campaign Lab follow-up added) and send-ready per the checklist above. **Not yet sent** — operator sends, then logs each send/reply here same-day. |
| 2026-12-14 | Campaign Lab | Text message (operator) | **Sent** (follow-up draft above). **Replied same day, both asks yes:** (1) willing to provide a letter/note of support for the NLnet application; (2) happy to distribute "claim your record" to candidates/agents **if made easy + intuitive**. In response the same day: prominent claim button on candidate records, 2-minute claim-form microcopy, new `/claim` landing page, and the distributor pack in [claim-distribution.md](claim-distribution.md). Support-letter draft for their letterhead: [nlnet-application.md](nlnet-application.md) Attachment draft. Applicant type stays **Individual** with their letter attached. |
