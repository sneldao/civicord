# Build Break (buildbreak.sh) — opportunity decision note

> Decision record revised 2026-12-15. Event runs 2026-12-14 → 2027-01-15.
> Current decision: **do not force a Week 1 entry**. Reassess when the weekly
> partner set matches a surface that is independently useful to Civicord, and
> only after the higher-priority outreach sends are moving. Canonical product
> plan for the possible watch/alert surface: [steward-desk.md](steward-desk.md).
> Implementation update: a Convex development backend and idempotent evidence
> import now exist, but there is still no live Convex-backed user surface,
> partner integration, production deployment or entry decision.

## Event facts

- Five-week virtual build event run by Convex with 12 partners: WorkOS,
  Firecrawl, Daytona, Treg, Photon, Composio, Mastra, AssemblyAI, Revyl,
  Supermemory, Entire and Sentry. More than $18k in prizes is advertised, but
  the visible Week 1 pool is mostly hardware, credits and subscription time —
  not a cash-first prize pool.
- Each week requires an app built with **Convex and at least one Build Break
  partner**. Judges and agents inspect the repo/project to confirm real use;
  a dependency or marketing claim is not enough.
- Submission requires sign-in on buildbreak.sh, a live URL and a public GitHub
  repo. One submission per person/team per week; entries can be edited until
  that week closes; the same app may be re-entered in a later week. Teams max
  2. Entrants must be 18+.
- Weeks 1–4 close Sunday 11:59 PM PT. Week 1 is **2026-12-14 → 2026-12-20**.
  The reference FAQ says Week 5 closes Friday 2027-01-15 at **5:00 PM PT**;
  the file header also carries a later end timestamp, so treat 5:00 PM PT as
  the operative conservative deadline.
- Winners are announced 2027-01-22.
- Machine-readable event reference: <https://buildbreak.sh/llms-full.txt>.
- The organiser flow expects a public evidence-based build log. The official
  skill writes root-level `hackathon.md`; that is different from this internal
  decision note in `docs/`.

## Week 1 alignment check

The visible Week 1 partner cohort is **Treg, Photon and Revyl**. That matters:

- **Photon** is the most plausible product fit if the entry is a civic
  watch/alert product with real notification delivery, but contact collection
  introduces privacy/consent copy and operational responsibility Civicord has
  so far avoided.
- **Treg** could provide external enrichment or live web/data calls, but that
  is not currently a core Civicord dependency and could become a per-call cost
  centre rather than a durable public artifact.
- **Revyl** could genuinely help test the product surface, especially mobile
  and visual flows, but it is stronger as build/QA tooling than as a
  user-facing product capability.

Firecrawl, Sentry, Composio and Daytona may be better semantic fits, but they
are not the visible Week 1 prize partners. If their weeks appear later, the
opportunity should be reassessed rather than forcing a mismatched Week 1 build.

## Fit for Civicord

Conditional medium — potentially useful as product infrastructure, but a poor
reason to distract the current roadmap:

- Civicord already has a live canonical product URL:
  <https://civicord.pages.dev>. The missing submission artifact is therefore
  not “a live product URL”; it is a **live Convex-backed surface**.
- The evidence-refresh pipeline is real and current: Archil worker shards,
  crawl → normalize → store → digest, proven 2026-12-15 in
  [archil-holiday-hackathon.md](archil-holiday-hackathon.md).
- A public watch/alert layer is a genuine product need. The Zapier prototype
  note in [zapier-build-week.md](zapier-build-week.md) identifies the same gap:
  journalists need a consumable row/email when evidence changes, not another
  JSON artifact.
- Convex subscriptions are a plausible durable implementation for that need:
  public evidence-change events imported into Convex, live-updating watchlist
  pages, and explicit opt-in notifications.
- The strategic risk is equally real: Civicord’s credibility depends on static,
  openly licensed, independently inspectable artifacts. Convex must never
  become the canonical evidence store or make the public record depend on a
  proprietary backend.

## What an acceptable entry would look like

**Civicord Watchroom** — a small, bounded reactive layer over the existing
public evidence record:

1. Keep the static Civicord ledger, refresh snapshots, methodology and open
   data artifacts as the canonical public record.
2. Import completed evidence-refresh transitions into Convex as immutable
   `evidenceEvents`; do not write live fetch results straight into the public
   record.
3. Let a visitor watch a candidate, party, constituency or review class in a
   live-updating public page. Local anonymous watchlists are preferable to
   accounts unless notifications are actually implemented.
4. If notifications are in scope, collect the minimum contact data possible,
   explain retention and use plainly, and send only evidence-change alerts.
5. Use one partner in a way that survives inspection:
   - Photon for notification delivery, if contact/consent handling is worth it;
   - Revyl for real browser/mobile test evidence, if QA evidence is enough;
   - Firecrawl only if its status/redirect/robots semantics can be reconciled
     with Civicord’s existing evidence model;
   - Sentry for operational visibility into the refresh/import path;
   - Composio or Daytona only when they replace a real existing operational
     need rather than duplicating Zapier/Archil for the sake of a prize.
6. Maintain root `hackathon.md` as the public build log if entering. It should
   cite checked-in evidence for Convex and partner use, not aspirational copy.

## Non-goals

- No migration of canonical evidence storage into Convex.
- No per-user civic data collection unless notifications justify it.
- No replacement of the Archil evidence-refresh semantics with a weaker crawl
  signal just to claim Firecrawl usage.
- No diversion from the outreach sends, NLnet follow-up, May-2027 roster spike,
  or the frozen Netlify/Archil submission windows merely because Week 1 is open.

## Decision gates before entering

Enter only if all of these are true:

1. The weekly partner set matches the chosen product surface without contorted
   scope.
2. The watch/alert layer is something we would want even with no prize.
3. Outreach drafts are sent or deliberately scheduled, not displaced.
4. The implementation can stay bounded to a small reactive layer over existing
   evidence artifacts.
5. The live URL, public repo and root `hackathon.md` can all be made accurate
   before that week closes.

Until then, this remains a watch-the-weeks opportunity, not active work.
