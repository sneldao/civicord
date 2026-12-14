# NLnet Restack application — paste-ready draft (2026-12-14)

Status: **SUBMITTED 2026-12-14, code `2027-01-1c5`** — complete draft against
the live form at <https://nlnet.nl/propose/> (Restack, deadline
**3 Jan 2027, 12:00 CET**), filled in ego-browser and submitted by the
applicant. Kept as the submitted-text record. Companion analysis:
[nlnet-ois.md](nlnet-ois.md). Character counts verified against the form's
limits at writing; re-check after any edit before pasting.

**Before submitting, the applicant must:**

1. Rewrite the answers in their own words where they do not sound like them.
   NLnet asks for proposals "made by humans, not AI"; this draft is
   AI-assisted (see AI disclosure field below) and must be owned, edited and
   attested by the applicant.
2. Replace every `[APPLICANT: …]` placeholder (name, email/token, rate
   confirmation, other-funding confirmation).
3. Decide applicant type: **Individual (United Kingdom)** is the draft's
   assumption — the maintainer is UK-based, and the UK is Horizon
   Europe-eligible, so 100% of funds to the UK applicant satisfies the
   European-dimension criterion (≥60% of funds to people from eligible
   countries). Applying through Campaign Lab remains possible if they agree
   to act as applicant/host (see outreach follow-up draft) — decide before
   submitting, not after.
4. Complete AI disclosure honestly: select "Yes," and paste the actual
   prompts/interactions (or attach the session log) in place of the summary
   draft below.
5. Request the email token (`token-request@nlnet.nl`) early; do not leave
   validation to deadline day.

---

## Fund

Restack Fund

## Proposal title

Civicord — an open, longitudinal public record of election campaign websites

## Project website(s) / repositories

- https://civicord.pages.dev
- https://github.com/sneldao/civicord

## Summary (max 1000 characters)

Civicord tracks what political campaigns publish on their own websites over
time: which candidate sites still respond, where they redirect, and which
published sentences disappear. It is already operational for the UK 2024
general election (2,375 candidate websites across 650 constituencies,
audited September 2026, published as a static, CC-BY dataset with stable
identifiers). This proposal funds the maturity work Restack exists to pay
for: hardening the two-stage audit vantage so "blocked" is never misread as
"dead", productionising the candidate claim/correction channel, running the
pipeline live through the May 2027 UK local elections, and proving the same
pipeline on a second jurisdiction (France). All code AGPL-3.0, all data
CC-BY, all methods deterministic and reproducible.

## Proposed effort — tasks, budget, rate, expenses (max 4000 characters)

Rate: €300/day (8h) cost-recovery for maintainer time. Total requested:
€23,400 over ~12 months, starting on award.

WP1 — Audit vantage hardening and methodology (18 days, €5,400).
The September 2026 audit showed 88% of domains one vantage called dead
still answered from a residential connection — bot-blocking masquerades as
removal. Deliverables: the two-stage procedure (datacentre audit, then
residential re-check of inconclusive rows) hardened into documented,
reproducible code with a public methodology page; honest classification
(bad-response classes never presented as deletion or intent); a second
vantage provider integrated so the digest does not depend on one network;
regression fixtures from the measured September cases.

WP2 — Claim and correction channel (18 days, €5,400).
Candidates and roster stewards can already submit corrections through a
public, inspectable queue with maintainer decisions logged openly.
Deliverables: abuse and impersonation hardening (rate limits, provenance
checks, audit trail), a verified-claimant path using delegated write
authority over one's own record (no central account database), steward
documentation and onboarding so election-monitoring organisations can run
roster care without the maintainer in the loop, and an assessment of
register-hosting options including mainnet migration costs (testnet
records are labelled as such today; nothing here claims permanence).

WP3 — Live election exercise, UK local elections May 2027 (22 days, €6,600).
Roster spike in March (local candidates are the hard case: many have no
website, IDs are sparser than parliamentary), baseline audit in April,
post-election audit and candidate-to-representative transition analysis in
May–June. Deliverable: a worked, dated deployment proving the pipeline
runs on a fresh roster under deadline pressure, plus a public election
report. Monthly re-audits continue on the existing cadence throughout.

WP4 — Second jurisdiction proof, France (12 days, €3,600).
Assemble a French roster from official sources (Interior Ministry results
as open data, professions de foi, Wikidata website links), mint stable
identifiers where none exist, and run the identical ingest/audit/diff
machinery. The French presidential election (~April 2027, ~12–15
candidates) is the cheap honest test if award timing aligns; the
deliverable either way is a dissolution-ready legislative deployment
(577 circonscriptions) with the roster-assembly pipeline built and
documented — not a press release.

Personnel subtotal: 70 days × €300 = €21,000.
Expenses: €2,400 — residential-proxy/vantage credits for WP1 re-checks,
static hosting and archival storage for monthly snapshots.
Total: €23,400. No equipment, no travel beyond one optional conference
trip if funds allow (not budgeted).

## Comparison with existing efforts (max 4000 characters)

Civicord joins existing public sources rather than replacing them, and is
built to stay compatible with each:

- **Campaign Lab's candidate-website scrape (April 2025)** is our upstream
  baseline, reused under CC-BY with credit (agreed September 2026). It is a
  one-off scrape; Civicord adds the longitudinal layer it does not attempt:
  repeated audits, change signals, and per-candidate continuity across
  elections.
- **Democracy Club / YNR** provides the stable person identifiers we key
  on. They publish who stood; nobody publishes, from that key, what those
  candidates' own web presence did afterwards. We would rather feed a
  website-status field back than keep a parallel silo — that conversation
  is open (outreach drafted).
- **EDGI's Web Monitoring** (US) is the closest prior art for monitoring
  government web presence. Civicord differs in subject (campaigns, not
  agencies), in identifier discipline (every record keyed to a person ID
  and a stable URL), and in honesty constraints: our taxonomy separates
  the HTTP-response axis from the change-signal axis by design, and never
  presents an observation as intent. We study their version/diff model
  and would contribute learnings upstream.
- **Library of Congress Elections Web Archive / End of Term** and the
  **UK Web Archive** preserve captures. Civicord does not compete with
  archives; it publishes derived, citable text and diffs (not raw HTML),
  which reading-room access models cannot serve. A seed-nomination
  relationship with UKWA for future elections is exactly the kind of
  interoperability we want.
- **Internet Archive Wayback Machine** is a primary source upstream of our
  significance sampling, not a competitor: we score before/after text
  overlap on samples and label the limits, rather than reproducing their
  corpus.

What is new, in one line: an auditable, per-candidate, longitudinal record
of campaign web publishing — joinable to rosters, correctable by its
subjects, and published as open data a static site can serve for years at
near-zero cost.

## Technical challenges (max 4000 characters)

1. **Vantage bias is the central measurement problem.** In September 2026,
   88% of sites a datacentre vantage classified as dead still answered
   from a residential connection (403/429 bot-blocking). Any longitudinal
   claim built on one vantage is unsound; WP1 exists because of this
   number. Residual risk: residential re-checks are sample-based and
   quota-bound, so classes carry explicit uncertainty rather than false
   precision.
2. **Local-election rosters are incomplete by nature.** Many local
   candidates have no website at all, and independent candidates are
   under-covered by the usual identifier sources. WP3 treats "no site
   found" as a first-class, honest outcome and measures coverage instead
   of papering over it.
3. **France has no equivalent roster infrastructure.** There is no French
   Campaign Lab and no Democracy Club identifier; professions de foi are
   scanned PDFs whose text-extraction quality and redistribution terms
   must be verified per source (Interior Ministry open-data licence vs
   Wikidata CC0). WP4 budgets discovery, not just travel-sized assumptions.
4. **The claim channel is an abuse surface.** Letting subjects correct
   their own records invites impersonation. The design keeps a human
   decision log, publishes it, and never overwrites the underlying audit;
   WP2 hardens provenance before any delegated-write path widens.
5. **Continuity risk.** The dataset's value compounds only if audits keep
   happening after the grant. Mitigations are built into the budget
   (documented procedures a successor can run) and the outreach plan
   (institutional-home conversations with Democracy Club, Campaign Lab
   and peers are already drafted; see ecosystem answer).

## Ecosystem and users (max 2000 characters)

Main users, in order: **roster stewards** (organisations maintaining
candidate lists — Campaign Lab, Democracy Club, fact-checking desks) who
get a worst-first action digest with CSV export; **journalists** who need
citable before/after records; **researchers and archivists** who consume
the CC-BY dataset and stable IDs; **candidates and their agents**, who can
claim and correct their own record. Dependencies are public and credited:
Campaign Lab's scrape (CC-BY), Democracy Club person IDs, Wayback CDX,
and official election sources for France. The output format is
deliberately boring — static pages, JSON/CSV endpoints, documented
methodology — so any of these actors can adopt, mirror or inherit the
record without permission or vendor involvement. Institutional-home
conversations are under way: Campaign Lab has confirmed potential as home
and/or distribution channel and has agreed (December 2026) to provide a
letter of support for this application; Democracy Club, UK Web Archive,
EDGI and mySociety are the drafted outreach sequence. Long-term sustainability is
succession to one of these homes with the procedures and data formats
documented well enough to survive the handover — not a growth plan.

## Background (max 2000 characters)

[APPLICANT: rewrite in your own words; sketched from the public record.]

I built Civicord after Campaign Lab's April 2025 candidate-website scrape:
a Python audit pipeline (ingest, liveness audit, re-crawl, claim-level
diff, change signals), a fully static Astro frontend (5,412 pages: ledger,
constituency dossiers, per-candidate records, keeping-watch digests), and
open JSON/CSV endpoints. The September 2026 audit covered all 2,375
candidate websites (64% responding ~17 months after the scrape) and its
vantage-bias finding (88% bot-block artefact) is documented with the
methodology. The claim/correction flow shipped with a public decisions
log. Development is human-directed with AI coding assistance, disclosed in
the repository README. I also maintain the project's research notes
comparing adjacent efforts (EDGI, national web archives, Democracy Club)
so the work stays joined-up with the existing commons rather than
duplicating it. [APPLICANT: name your relevant prior projects/roles here,
and confirm country of residence (United Kingdom) for the European
dimension: the UK is Horizon Europe-eligible and 100% of grant funds go
to the UK-based applicant.]

## Other funding (max 1000 characters)

No institutional grant funding to date; the project has been
self-funded and built in the open since September 2026.
[APPLICANT: confirm — including any hackathon prizes received — before
submitting; amend this answer if anything applies.]

## AI disclosure — proposal writing (max 8000 characters)

Yes, generative AI was used in writing this proposal.

Model: Muse Ember 1.1 (OpenCode), 2026-12-14.

What it was used for: drafting this application text from the project's
own repository documents (README, docs/plan.md, docs/nlnet-ois.md,
docs/france-2027.md, docs/outreach.md, docs/stakeholder-usability.md) and
from NLnet's published Restack page, Guide for Applicants, European
dimension page and proposal form. The applicant supplied the direction
(“draft the NLnet application and refresh the outreach drafts”), reviewed
the outputs, and is responsible for the final text submitted.

[APPLICANT: replace this summary with the actual prompts/interactions
from your session, or attach the session log file in the upload field,
as the form instructs. Paste the real exchange — do not submit this
summary alone.]

## AI disclosure — existing codebase (max 1000 characters)

Yes. The existing codebase contains AI-assisted code. Development is
human-directed: architecture, data and design decisions and project
direction are human calls; AI coding tools (Qoder, Devin, Claude, Codex,
Cursor) have been used across pipeline, frontend and documentation, and
this is disclosed in the repository README. The funded work packages do
not depend on generative AI: audits, diffs and exports are deterministic
code whose outputs do not involve model text.

---

## Submission runbook (operator — the only remaining steps)

Target: **submit by 2 Jan 2027** (one-day buffer before the 3 Jan 12:00 CET
deadline). Everything above is paste-ready; these steps are the parts only
the applicant can do.

1. ~~**This week — Campaign Lab letter.**~~ **DONE 2026-12-14:** Campaign
   Lab agreed the same day to provide a letter/note of support. Applicant
   type stays **Individual** (UK) with their letter attached (draft below
   for their letterhead). Remaining: receive the signed letter (PDF/scan)
   and upload it; if it slips past 2 Jan, submit without it and offer it
   as a supplement — do not miss the deadline for paperwork.
2. **Token first (5 min, do not race this on deadline day).** Email
   `token-request@nlnet.nl` to validate the submitting address; keep the
   token email — the form needs it.
3. **Own-words pass (30–45 min).** Read each field aloud; rewrite any
   sentence that doesn't sound like you. Confirm the three factual
   placeholders: day rate (€300 is the draft's assumption), other funding
   (none to date unless prizes apply), and applicant name/country (UK).
4. **AI log (10 min).** In the disclosure field, replace the summary draft
   with the actual prompts/interactions from your drafting session, or
   upload the session log. Honest and complete beats polished.
5. **Paste + verify (15 min).** Fund = Restack; title/URLs as above;
   every field under its limit (counts in this file); re-read the
   rendered submission summary before sending. Optional attachment:
   a Campaign Lab support letter if received.
6. **Submit, then log.** Record the submission date + any reference in
   [nlnet-ois.md](nlnet-ois.md) Submission checklist, and tell the
   outreach contacts only if relevant (Democracy Club draft already
   mentions the application generically).
   **DONE 2026-12-14 — submitted, code `2027-01-1c5`** (applicant pressed
   submit in ego-browser after filling from this file; Campaign Lab signed
   letter still to follow as a supplement if received).
7. **If missed:** the next Restack call is 3 Mar 2027 — the draft carries
   over unchanged except dates; do not rush a defective submission to
   beat a soft deadline.

---

## Attachment draft: Campaign Lab support letter (for their letterhead)

> [Campaign Lab letterhead]
>
> [Date]
>
> To: NLnet Foundation — Restack programme
>
> Re: Civicord (sneldao/civicord) — support for a Restack application
>
> Campaign Lab supports Civicord's application to do the continuity work
> on an open, longitudinal public record of UK candidate campaign
> websites. Civicord builds directly on the candidate-website scrape we
> published in April 2025, reused with credit under CC-BY as agreed with
> the maintainer in September 2026. In September 2026 Civicord re-audited
> all 2,375 candidate websites against that baseline and published the
> results as open data with stable identifiers — work that complements,
> and we expect to feed into, the candidate-data ecosystem stewards rely
> on.
>
> We are additionally willing to help distribute Civicord's
> claim-your-record path to candidates and their agents in our network,
> so subjects of the record can verify and correct their own entries
> through a transparent, human-reviewed process.
>
> [Name, role — Campaign Lab]

[^1]: Operator note (not part of the letter): send Campaign Lab this text
    ready to paste onto their letterhead; attach the signed result (PDF)
    to the NLnet form. A short email from a campaignlab.org.uk address
    containing this text is an acceptable fallback if a signed PDF would
    slip past 2 Jan.
