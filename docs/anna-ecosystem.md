# Anna ecosystem — research insights and the Civicord app's place in it

Deep research 2026-11-30 (ego browser on anna.partners as the logged-in
developer, forum.anna.partners, the GitHub developer hub
`Anna-Partners/anna-developer-docs`, Tavily web search). Companion to
[hackathons.md](hackathons.md) §3 and [plan.md](plan.md) item 7; the app
itself is [anna/README.md](../anna/README.md).

## The company and the market

- Anna = **TalentSec Technology (Hong Kong) Limited**, brand "Anna AI OS"
  (@Anna_Partners on X, joined Feb 2026 — a very early platform).
- App Store: **69 published apps**; only ~14 have >100 installs; the top
  third-party app (EnglishBuddy) has 3,449. First-party apps (Apps, PPT,
  Music, Image, Studio, Chat) lead. **Distribution is the constraint, not
  competition.**
- **No civic, government, election or public-record app exists in the
  store** (search "election" → zero). Civicord would be the first.
- The `data` category (5 apps) is all finance/geo/crypto dashboards; the
  store UI also shows a Research category. Closest positioning archetypes:
  Earth Anomaly Observatory (1,319 installs — authoritative-source
  monitoring), SignalDesk (sourced research briefs), Tidewatch
  (claims checked against live data, mobile), Japan Company Intelligence
  (official government data + labeled AI interpretation — structurally
  Civicord's twin), TrustLens (AI answers verified against sources).

## How Anna works (developer hub)

- Architecture: frontend (web/desktop/mobile) → Nexus gateway → matrix
  runtime (LLM session + tool executor) + NATS streaming + Executa Hub.
- Three building blocks: **Tool Executas** (stdio JSON-RPC processes),
  **Skill Executas** (`SKILL.md` prompt-as-code), **Apps** (manifest
  bundling Executas + `system_prompt_addendum` + UI bundle, store-listed).
- **Apps are `#mention`-able agent capabilities.** On mention the system
  prompt grows a `<user_mentioned_apps>` block and three LangChain tools
  are injected: `open_app_view(app_id, view, payload)` /
  `update_app_view(window_uuid, …)` / `close_app_view`. The assistant
  summons the app's window mid-conversation; payloads arrive as
  `entry_payload` (numeric `app_id` only; `single_instance` merges + pushes
  the event into the running iframe).
- App-side AI: `anna.llm.complete` (single-shot) and
  **`anna.agent.session`** — multi-turn tool-using agents;
  **server-side tools are free for apps** (`web_search`, `doc_read`,
  `sheet_read`); sessions resumable by uuid. `conversation.*` (schema ≥4)
  is the durable-conversation surface Anna's own Chat app is built on.
- Publishing: push → cut (immutable freeze) → `submit-review` (pins the
  candidate version; server precheck) → admin approve (`publish: true`
  auto-publishes). Reviews 3–5 business days, no SLA, feedback arrives by
  email; `review_notes` are recorded server-side but null in the API.
- Mobile: opt-in `ui.form_factors` + a review-enforced checklist
  (≥320 px, safe-area, ≥44 px touch targets, no hover-only, single-window
  degradation, shell-injected viewport). Only ~12/69 apps are mobile-ready.
- Developer Terms: **no political-content restrictions**; standard
  IP/malware clauses; "listings, manifests, and permissions must match the
  actual behavior" — reviewers check that listing copy matches observed
  behaviour.

## Review criteria (the bar)

From the Founding Builder Program post (forum topic 205 §8):

1. **Complete App Experience** — usable UI, working backend, clear I/O,
   loading/error states.
2. **AI-Native Core** — "primary value must depend on AI reasoning or
   workflows. Superficial chatbot add-ons do not qualify." *This is the
   open question (topic 594, still unanswered).*
3. **Functional Completeness & Utility**.
4. **Distinctiveness & Reliability** — no clones; "operate consistently
   without broken external dependencies" (bundle-only Civicord is
   strongest-in-class here).
5. **User Experience**.

Portfolio state (as papa): doorknock / databard / brume **pending review**,
whoware **rejected** (reason by email — worth checking: it reveals how the
AI-Native bar is actually applied), anna draft.

## The money

- **Founding Builder Program**: recurring monthly grants by Qualified MAU,
  **portfolio-level** (all apps of one builder combined and deduplicated).
  Tier E 200+ MAU = **$50/mo**; C 1,000+ = $200/mo; B 4,000+ = $1,000/mo;
  A 10,000+ = $2,500/mo; S 20,000+ = $5,000/mo.
- **Qualification window extended to March 31, 2027** (2026-11-12 update);
  independent monthly cycles — qualify in any remaining month.
- Maintenance requirement: ≥1 meaningful improvement per calendar month.
  Fair-play: server-side records are the truth; paid/incentivized users
  disqualify.
- Weekly Developer Contribution Rewards (topic 253): 1,000 Anna Tokens for
  high-quality forum contributions.

## Where Civicord fits — the 2026-11-30 rebuild

The app is now **mention-first** (see anna/README.md):

- The assistant routes the question and opens the window with a payload;
  `{"seat": "…"}` renders the record directly (deterministic, zero model
  calls), `{"question": "…"}` prefills the ask box.
- The **AI live check** (host agent session, free server-side web tools)
  fetches the recorded sites *now* and reports what they serve — AI does
  the fresh-checking, the committed ledger stays the citable spine; its
  output is labeled amber and never saved.
- This is the strongest honest AI-Native-Core answer: AI reasoning
  determines which record the user sees and does genuine agentic work at
  the live-check surface, while every citable sentence comes from the
  committed snapshot by design.

## Review intel from the same builder account (Brume/Doorknock/DataBard)

The portfolio has been through the review grinder — Brume's **six rounds**
(rejections, each one lesson: four-platform executa builds; lost progress on
closed windows; endless startup spinners; then rounds 4–6 all "a reviewer
quoting a fact the model invented"), Doorknock's reviewer UX notes
(About + multi-screen, TL;DR, deep links), and DataBard's round-3 reply
(Nov 29) — not a rejection but a co-design prompt: move from *finding*
issues to *resolving* them. What this means for Civicord:

- **Civicord already satisfies the hard-won rules:** bundle-only (no
  executa), checkpointed progress, time-boxed startup ending in Retry, no
  model-written text in the record. The one exposure is the **AI live
  check**: its model output is labeled and never saved — and, since
  v0.2.1, it carries a **grounding gate**: only lines that begin with one
  of the recorded campaign URLs render; anything else the agent says is
  withheld (Brume's rounds-4-6 lesson, applied the same evening as
  submission). Still weaker than Doorknock's excerpt gate — presence of
  the URL is proven, not the figures after it — which is why the block is
  labeled "not the record" and saves nothing.
- **The memory trap is real and was triggered:** two research chats
  (raw `#civicord` text, mention never attached) had the agent memorize
  "Civicord is a website with a free API" and even a factually wrong
  "Watling went dark" claim — the exact DataBard failure mode that taught
  the chat agent to bypass the app. **Cleaned 2026-11-30:** five wrong-mode
  memories deleted, one correct-mode preference created ("open the
  Civicord app window; do not answer from web research or call the
  website API"). Check `/memory` after any future web-mode chat.
- **The manifest addendum appears to inject only for listed apps**
  (DataBard's finding) — so the chat→open path cannot be truly verified
  until Civicord is listed; re-verify on approval.
- Reviews can drag: Brume has been in review since 17 October; "3–5
  business days" is the stated, not the observed, pace. Reply emails to
  dev@anna.partners work (DataBard's round-3 reply).
- Account-side facts worth knowing: the narration model is BYOK
  (`byok:nebius/zai-org/GLM-5.3-Flash`); a free account holds 1,000 CU;
  a qualified run needs a signed-in user, the declared primary function,
  and a meaningful result — a bare `storage.set` does not count, a
  successful `llm.complete` producing the result can.

### Roadmap: v0.3.x — the record instrument (shipped in review)

The personal civic watchlist shipped inside the review window: pin any
public page, dated snapshots via the host's `web.fetch` (SDK v0.13.0 wire
contract, verified live), deterministic sentence diffs, copy-citation
(the platform's `share.*`/upload path is CORS-blocked from the dashboard
origin — a platform gap, recorded in anna/README.md), the UK ledger as
bundled day-one content. The universal layer that makes the app useful to
any politically engaged user anywhere. Spec + verification record:
[anna-watchlist.md](anna-watchlist.md).

### Submission record (2026-12-01 — under review, v0.3.2 pinned)

**Under review, v0.3.2 pinned (`pending_review`), app_id 1104.**
**Superseded 2026-12-14: the v0.3.x submission was rejected on product
form under Publishing Standards v1.0 (not on bugs), and v0.4.0 — a
Tier-0 browse/pin/export workspace with AI demoted to opt-in — is built
and committed but not yet pushed/cut. Living status: [anna/README.md](../anna/README.md)
Submission status.** The
candidate was re-pinned four times, each step verified live on the
production host before the next: v0.2.1 (live-check grounding gate) →
v0.3.0 (watchlist) → v0.3.1 (fixed a corrupted merge in bundle/app.js
where a stray `boot();` inside `wire()` made startup recurse and duplicate
the UI — caught by live verification, now guarded by a source-integrity
smoke check) → v0.3.2 (the real `web.fetch({urls: [...]})` wire contract
plus distinct status lines for the host's consent-card and quota refusal
states). End-to-end pin storage on production remains gated on the
account's exhausted service quota (free tier) — the refusal is honest and
distinct; mechanics up to the quota gate are proven. Original v0.2.1
submission notes below.

1. Topic 594 — answer never came; the round was spent on the strength of
   the mention-first build instead.
2. `app_id` 1104 minted by first push; recorded in `anna/app.json`.
3. Listing: logo (record-card mark) on the platform CDN, 4 screenshots
   (raw GitHub URLs), homepage + support URLs, honest copy; category
   `data` (`reference` is not a supported category).
4. Fresh-install Cloud Agent check passed on the real host: dock →
   window boots → one in-app ask → Clacton routed → committed record
   rendered with limits; AI live check offered by the host. Operational
   note: the `#civicord` mention chip must be clicked to attach — raw
   text does not register the mention and the assistant researches the
   web instead of opening the app.
5. Feedback arrives by email; rejection is recoverable (edit + resubmit).
   The Founding Builder window (March 31, 2027) now turns on the review
   outcome and distribution, not on more building.

### Distribution thesis (why 200 MAU is reachable)

Politics is a news-cycle query category with zero in-store competition;
the UK local elections (May 2027) sit just outside the qualification
window, but by-elections and campaign-season questions do not. Campaign
Lab is the natural distribution channel into exactly the people who would
ask these questions daily; the app's saved-answer loop gives them a
returning reason. Target Tier E inside the window, portfolio-combined with
doorknock/databard/brume.
