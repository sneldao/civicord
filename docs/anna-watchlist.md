# The record instrument — v0.3.x spec: the personal civic watchlist

**Pin any public page. Keep what it said. See what changed. Cite it with
its limits.**

Status: **v0.3.2 under review (2026-12-01), increment shipped** — pins core,
watchlist view, the {"url": "…"} payload vocabulary, the production
web.fetch wire contract ({urls: [...]}), honest refusal states (consent
card, quota), 45 tests + 16 smoke checks green (see anna/README.md Flow §6
and the Verification record below). The share card was dropped — a platform
gap (CORS-blocked presigned PUT), not an app choice; copy citation stands
in. This
is the abstraction leap: from "we tracked UK candidates for you" to "track
what you need tracked" — the same honest machinery, aimed at any public
web presence anywhere in the world. The UK ledger stays in the bundle as
day-one content: batteries included, never empty.

Companion to [anna/README.md](../anna/README.md) (the shipped app) and
[plan.md](plan.md) item 7.

## Why this is the level up

The current app answers a UK question. The *mechanism* is universal: a
committed, dated snapshot of what a public web presence said; a later
re-check; what changed; the limits of that knowledge; a citable record.
Every politically engaged person, anywhere, has a URL they do not trust
to stay stable. Nobody in the 69-app store serves them.

## What stays sacred (invariants — the moat, unchanged)

1. **Record, never analyze.** The app reports what the check could see.
   It never characterises change as intent, deletion or conduct. Analysis
   belongs to the user.
2. **No model text in the record.** Pin snapshots and checks come from
   `anna.web.fetch` — host-managed, SSRF-guarded, **byte-true page text,
   not agent transcription**. The model's only jobs stay closed-set
   routing and (already gated) live-check narration.
3. **Limits always travel.** Every pin, every check, every share carries
   its date, its method and its caveats.
4. **Personal pins are the user's.** They live in the user's own Anna
   storage; the public ledger on civicord.pages.dev stays a separate,
   curated tier. Pins are private until the user shares one.

## User stories

- A journalist pins a ministry's policy page the day a story runs. Three
  weeks later the page is edited; the check shows the removed sentences,
  with the capture date. The share card goes in the article.
- A researcher pins five party manifesto pages before an election and
  re-checks after — the record of what each party published, per date.
- A citizen pins a state broadcaster's corrections column; a council
  budget PDF's landing page; an official's bio.
- A campaigner pins the other side's issue pages — and their own, to keep
  their record citable.

## Product surface

- **Pin** — paste a URL (public pages only; the form copy says *pages and
  public figures in public roles*). One `web.fetch` → extract main text →
  store the dated snapshot (hash-pinned). Bounded: cap stored text per
  check (≈32 KB), keep the last 5 checks per pin.
- **Check** — one `web.fetch` per press → deterministic sentence diff vs
  the last stored snapshot → change signal (kept / no-longer-found /
  added counts + samples), plus HTTP-level facts. Never a finding about
  intent. One fetch per press keeps quota honest.
- **Watchlist** — the pin list, newest-check first, with per-pin status.
  Opens as a second view (`views: ["main", "watchlist"]`).
- **Cite** — copy-as-text and a **citation share card**
  (`share.*`, the platform's growth loop — DataBard blazed the flow:
  `files.upload_init → PUT → upload_finalize → share.publish`): a
  self-contained card of the record with its limits, shareable anywhere.
- **UK ledger** — unchanged: seat records, the ask flow, the live check.
  The watchlist is additive; `{"seat": "…"}` payloads keep working.

## Addendum vocabulary (v0.3.0)

`open_app_view` payloads grow one shape: `{"url": "…"}` → opens the
watchlist view with the pin form prefilled; `{"url": "…", "check": true}`
→ runs one check on an existing pin. The assistant's fixed chat reply
gains a watchlist variant. No other chat behavior changes: the window is
still where answers live.

## Bundle design (sketch)

```
bundle/
  pins.js        pin schema, extractMainText (deterministic), sentence diff,
                 storage read/write under civicord/pins/<id>, bounds
  watchlist.js   the watchlist view: list, pin form, check, statuses
  card.js        the citation share card (self-contained, limits attached)
test/
  pins.mjs       extract/diff/bounds cases; no-private-data checks
  watchlist.mjs  list/pin/check flows against the fake host (web.fetch stub)
```

- `pins.js` reuses the sentence-diff discipline the UK ledger already has
  (the pipeline's claim-diff logic, simplified to kept / removed / added).
- Storage: `civicord/pins/<id>` `{v:1, url, title, firstAt, checks:[{at,
  hash, status, keptCount, removed:[…≤5], added:[…≤5]}]}` — counts and
  bounded samples only; full text capped as above.
- Quota: one `web.fetch` per pin, one per check, one share upload per
  card — visible in the run feed, like the ask flow's shortlist steps.

## Honest limits (render with every pin and share)

- "This records what an automated fetch could see on the dates shown. A
  missing sentence is not proof of removal; an unchanged page is not
  proof of honesty."
- "Pins watch **public pages**. Do not use this to track private
  individuals." (Also the review-risk mitigation — Doorknock's lesson
  applied at the copy level.)

## Ecosystem amplifiers

1. **Citation share cards** — the growth loop; the natural "copy
   citation" surface this product already owns.
2. **A Skill Executa** ("how to cite a web record / read a change
   signal") ships to the Hub without the app and funnels to it.
3. **Store positioning**: the Research framing, one line: *"The record
   instrument for public web pages — batteries included with the UK
   election ledger."*
4. **Review-reply usage**: if the v0.2.1 review comes back as a
   co-design prompt (DataBard round-3 pattern), this is the reply build.

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| Private-individual use | Form + limits copy says public pages/public roles; no person-search features in v1 — URL paste only |
| Quota burn | One fetch per action, always; run feed shows the cost line |
| Storage bloat | 32 KB/check cap, 5 checks/pin, counts + bounded samples |
| Neutrality drift | The diff reports sentences, not motives — enforced by the schema (no motive field exists) |
| Scope creep past review | Nothing in v0.3.0 touches the reviewed UK flows; new view is additive |

## Non-goals (explicit)

No change-signal "interpretation," no actor attribution, no scraping
beyond one page per action, no alerts/scheduling (a check is a press, not
a cron), no analysis of any kind. The record is the product.

## Verification record (2026-12-01)

1. **`web.fetch` wire contract — CONFIRMED against the production SDK
   source (v0.13.0)**: `anna.web.fetch({urls: [...], format?, max_chars?,
   timeout_ms?})` — plural `urls`. The local harness shape guess
   (`{url}`) was wrong and produced a silent fetch failure; fixed in
   v0.3.2 and live-verified on production.
2. **Host gating — CONFIRMED live**: `web.*` needs no manifest
   declaration (schema: "available to any installed App without
   declaration"), but the first call before the user grants per-app web
   access returns APP_NOT_GRANTED (consent card), and every call is
   quota-bound to the account (APP_QUOTA_EXCEEDED when exhausted). Both
   states render their own status lines as of v0.3.2.
3. **End-to-end pin on production — blocked on plan Energy, not on any
   key**: the papa account is on the free plan (1000 Anna Energy/month,
   **0 remaining**, no reset date shown). `web.fetch` consumes plan
   Energy and BYOK keys cannot serve it — verified 2026-12-01: a fresh
   Nebius TokenFactory key (org credit $108.90, billing active) was
   minted, and the platform's BYOK ("Apps & plugins use my API Key by
   default", Nebius provider `api.tokenfactory.nebius.com/v1`,
   Verified) covers **LLM calls only**. With BYOK active the route
   flow works live with zero Energy (Gravesham ask → model picks →
   record rendered), but the pin still refuses with APP_QUOTA_EXCEEDED
   — correctly, storing nothing. The happy-path snapshot, the
   consent-card approval and the check-diff flow remain exercisable
   only after an Anna subscription upgrade or Add-on Quota purchase
   (paid), or a quota reset. Mechanics up to the host's quota gate are
   proven: install → dock → boot (3 chips, once) → watchlist door →
   pin form → wire call → honest refusal. Reviewers install on their
   own accounts, so review of the flow is not blocked by this.
4. `storage/quota_status` ceiling for the pin budget — still unprobed
   (needs a successful pin first).
5. Share card — dropped: `files.upload_init` (R2 presigned PUT) is
   CORS-blocked from the dashboard origin (DataBard's finding); copy
   citation stands in.

## Sequencing

1. Review outcome on v0.2.1 → ship this as v0.3.0 (the first "meaningful
   monthly improvement" the grant program requires, and the featured-app
   story if they ask for one).
2. Build order: `pins.js` + tests → watchlist view → share card →
   addendum vocabulary → captures → cut.
3. The May-2027 roster work and France 2027 stay on their own track; the
   watchlist does not gate them.
