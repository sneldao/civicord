# Netlify Unwrapped Week 2 — Civicord Morning Ledger

**Decision, 2026-12-15 UTC:** enter Week 2 with a narrow new work-tool surface:
**Civicord Morning Ledger**, a morning evidence desk for journalists, campaign
researchers, and civic stewards. It answers: *what changed on the campaign web
while we slept, which rows deserve human review first, and what can — and cannot
— be concluded from the evidence?*

This is a derivative work-tool surface, not a claim that the pre-existing
Civicord site became a new app. The new work is the focused morning workflow,
the evidence-priority worklist, the Netlify-hosted serverless brief path, and
the visible primitive telemetry. Civicord's existing public-record data and
design language are the substrate.

## Why this surface

Week 2 asks for either a work tool a team opens every morning or a year in
review, using Netlify AI Gateway or Netlify Database as a core primitive. The
morning-worklist reading is the better fit:

- the Archil evidence refresh completed on 2026-12-15 UTC gives the surface a
  real operational dataset: 2,136 unique URLs, 2,375 candidate rows, 72/72
  shards returned, 1,127 normalized bodies, and 598 changed subject rows;
- the output is a work queue, not a content generator: researchers still make
  the judgement, but the system orders the rows and writes a bounded evidence
  brief;
- the dataset is differentiated in the hackathon field: not another GitHub
  Wrapped, standup generator, or generic morning brief;
- the caveats are intrinsic to the product: every generated claim must be
  traceable to a fetched row, and unresolved uncertainty remains visible.

## Scope for the deadline build

In scope:

1. A standalone `/morning` page in the existing Civicord frontend, deployed as a
   new Netlify site rather than replacing the canonical Cloudflare deployment.
2. A generated, bounded morning-worklist dataset from
   `data/out/archil_refresh_full20261215T0416Z/evidence-refresh.jsonl`, enriched
   with party/constituency metadata from the existing committed frontend data.
3. A serverless `/api/morning-brief` endpoint using Netlify AI Gateway. The
   endpoint receives a row key, reconstructs the evidence packet server-side,
   asks the model for a structured JSON brief, validates citations, and returns
   model/token/latency provenance.
4. Static SQL-style aggregate telemetry in the page: row counts, transitions,
   review classes, and query/build provenance. If Netlify Database provisioning
   is stable inside the timebox, the same rows are mirrored into Postgres and
   the API reports whether it served from Netlify Database or the bundled
   fallback.
5. A visible methodology panel: operational status change is not proof of
   intent, permanence, removal, or wrongdoing.

Out of scope:

- recrawling websites at request time;
- porting the whole Civicord ingestion/audit pipeline to Netlify;
- candidate authentication, corrections, ENS, chain writes, or the TapeOut
  mirror;
- accusation-style language. Rows are review leads, not findings of misconduct.

## Primitive-use boundary

The AI brief is not decoration. It is the only natural-language synthesis path
on the page and must obey this contract:

- input evidence is selected server-side from the refresh rows;
- the model must return structured JSON;
- every substantive claim must carry a citation object;
- citations must reference the source URL, final URL, prior audit state, or
  current fetch state supplied in the packet;
- server code rejects or visibly marks ungrounded output rather than silently
  cleaning it up;
- the page displays model, latency, token usage, cache state, and whether the
  data row came from Netlify Database or the bundled fallback.

## Data caution

The refresh compares one operational pass with the prior published audit. A
`live -> http_error` transition means the URL behaved differently during this
fetch, not that a campaign deliberately removed content. A `robot_denied` row
may mean bot protection, not disappearance. A host change is a strong review
signal but still requires human inspection. The UI must preserve that framing.

## Submission notes

- Theme: **Work tools**.
- Working name: **Civicord Morning Ledger**.
- One-sentence pitch: *A morning evidence desk that turns a nationwide campaign
  website refresh into a cited, review-ready worklist — AI drafts the brief,
  the public record keeps it honest.*
- New-work explanation: the morning worklist, AI-brief contract, Netlify
  serverless deployment, database mirroring, citation validation, and focused
  UX were built for Week 2 on top of the owner's existing open Civicord data.

## Implementation status, 2026-12-15 06:25 UTC

**Production is live and publicly accessible:**
<https://civicord-morning-sportwarren.netlify.app/>

Verified production primitive path:

- `/api/morning-worklist` returns HTTP 200 with
  `dataSource: "netlify-database"`; the production migration
  `20261215000100_morning_ledger` is applied and holds the 598-row worklist.
- `/api/morning-brief` returns HTTP 200 through Netlify AI Gateway using
  `gpt-6.1-sol`; the first verified Alan Cook brief returned `grounded`
  validation, 828 input / 640 output tokens, and a database cache write.
- Repeat brief requests are served from the `morning_briefs` Netlify Database
  cache in about 0.7–1.3s and visibly report `netlify-database · cache hit`,
  the original model, token counts, and generation latency.
- Demo rows pre-cached for instant judging: Alan Cook, Ammar Waraich, Gareth
  Johnson, Andrew Rosindell, and Jordan Fox.
- Evidence screenshots for submission are in
  `docs/assets/netlify-unwrapped-week2-workdesk.jpg` and
  `docs/assets/netlify-unwrapped-week2-primitive.jpg`.
- Final browser check: HTTP 200 on the root page and both APIs; axe-core reports
  zero certain violations, with only manual color-contrast review items caused
  by the page gradient.

Deployment notes:

- Netlify team slug: `sportwarren`; project:
  `civicord-morning-sportwarren` (`2624985e-d30c-4f4a-a987-e6dbfcea1085`).
- The initial CLI-created site enforced edge login (`sso_login: true`); it was
  explicitly disabled through the Netlify API so judges can access the app.
- The first full-site manual deploy built all 5,414 Civicord pages but failed
  during upload with Netlify CLI/API `422 no records matched` across more than
  9,000 files. The production entry therefore uses a deliberately narrow 29-file
  publish unit: the morning surface plus shared CSS/JS, methodology,
  journalist, browse shell, favicon, search/ledger metadata, and the two
  serverless functions. The Database migration still provisions and applies
  automatically because `@netlify/database` and `netlify/database/migrations/`
  are present in the linked project.
- Do not redeploy after the Week 2 deadline unless Netlify's rules permit it;
  the current production deploy is the submission candidate.

## Submission status

**Submitted by the owner at about 2026-12-15 06:38 UTC**, before the Week 2
deadline. The production candidate remains
<https://civicord-morning-sportwarren.netlify.app/>. Do not redeploy production
until Netlify's winner-announcement/rules window permits it.

## Submission form copy

The final legal agreement and account authentication must be completed by the
owner. Prepared field values:

- **App name:** Civicord Morning Ledger
- **Describe your app in one line:** A morning evidence desk that turns a
  nationwide campaign-website refresh into a cited, review-ready worklist —
  AI drafts the brief, the public record keeps it honest.
- **Theme:** Work tools
- **Netlify primitive used:** Netlify AI Gateway *(select this in the
  one-choice form; the usage text makes the paired Database use explicit)*
- **Live site URL:** <https://civicord-morning-sportwarren.netlify.app/>
- **Test username/password:** leave blank; no login required
- **Code repo URL:** <https://github.com/sneldao/civicord> *(optional; most
  useful if the Week 2 branch/changes are pushed before submitting)*
- **Netlify team:** `sportwarren`
- **Screenshot:** `docs/assets/netlify-unwrapped-week2-primitive.jpg`
- **How does your app use the primitive?**

  Morning Ledger uses Netlify Database as its worklist and evidence-cache
  plane: 598 campaign-web refresh rows are provisioned through migrations,
  aggregated server-side, and reused for brief caching. Netlify AI Gateway is
  the synthesis plane: `/api/morning-brief` builds a server-side evidence
  packet, generates structured JSON with `gpt-6.1-sol`, validates every
  citation id against the packet, and returns model, token, latency and cache
  provenance to the UI. The product boundary is explicit: AI drafts; database
  rows decide what may be said.
