# Docs index — where things live

`docs/` holds two kinds of writing: **canonical** documents that describe
the system as it is (keep them true in the same commit that changes the
system), and the **archive** — dated working records (submissions, demos,
hackathon entries, reviews) kept for provenance, not maintained as truth.
Start with the canonical three; everything else is supporting detail or
history.

## Canonical — read these first

| Doc | Owns |
|---|---|
| [architecture.md](architecture.md) | System design: data model, pipeline phases, data sources, frontend map layer, what we deliberately did not choose |
| [experience.md](experience.md) | How surfaces are designed: the three species (hub / record / utility), composition principles, shared kit, honesty invariants, public wayfinding, migration ledger |
| [cartography.md](cartography.md) | Map language: *Archive = text, Map = picture* — halftone hex + pointillist encodes, visual encoding and a11y methods |
| [ops.md](ops.md) | How we run it (internal): Cloudflare accounts, deploys, data snapshots, ENS publish, gotchas. **Read the deploy section before any deploy** |

Companion rule, stated once here: `architecture.md` owns data principles,
`cartography.md` owns the map language, `experience.md` owns the
experience layer, `ops.md` owns operations. If a fact seems to belong to
two, it belongs to the first of those that matches — link, don't duplicate.

## Live supporting docs

| Doc | Owns |
|---|---|
| [change-feed.md](change-feed.md) | Change signals v0 + content chronology roadmap |
| [claim-flow.md](claim-flow.md) | Claim-your-record flow, abuse model, MVP scope |
| [claim-distribution.md](claim-distribution.md) | Partner pack for distributing "claim your record" |
| [deweb-mirror.md](deweb-mirror.md) | Public verification guide for the Holborn DeWEB mirror |
| [tapeout-operations.md](tapeout-operations.md) | Internal TapeOut runbook: env vars, signing, update policy |
| [cadence.md](cadence.md) | Refresh loop: monthly audit, quarterly re-crawl, election overrides |
| [significance-labelling.md](significance-labelling.md) | "Politically relevant vs arbitrary" calibration |
| [personas.md](personas.md) · [persona-recipes.md](persona-recipes.md) · [stakeholder-usability.md](stakeholder-usability.md) | Who uses this, their cadence/jobs, and copy-paste recipes per persona |
| [validation-outreach.md](validation-outreach.md) | Incident-led validation scripts and adoption/disconfirmation signals for the priority individual personas |

## Archive — dated records, not maintained truth

Kept verbatim for provenance. Do not edit these to reflect the present;
write a new dated entry in the canonical doc instead.

- **Submissions & applications:** [amazon-submission.md](amazon-submission.md),
  [amazon-feedback.md](amazon-feedback.md), [nlnet-application.md](nlnet-application.md),
  [nlnet-ois.md](nlnet-ois.md), [submission.md](submission.md),
  [tapeout-submission.md](tapeout-submission.md), [hackernoon-decentralize-ai.md](hackernoon-decentralize-ai.md)
- **Hackathons & programmes:** [hackathons.md](hackathons.md),
  [archil-holiday-hackathon.md](archil-holiday-hackathon.md),
  [buildbreak.md](buildbreak.md), [zapier-build-week.md](zapier-build-week.md),
  [netlify-unwrapped-week2.md](netlify-unwrapped-week2.md),
  [france-2027.md](france-2027.md) (next-region strategy note)
- **Demos & talks:** [demo-script.md](demo-script.md), [demo-script-mcp.md](demo-script-mcp.md),
  [demo-checklist.md](demo-checklist.md), [demo-cards.html](demo-cards.html),
  [campaign-lab-demo.md](campaign-lab-demo.md), [eac-demo-log.json](eac-demo-log.json)
- **Reviews & feedback at a point in time:** [ux-review.md](ux-review.md),
  [FEEDBACK.md](FEEDBACK.md), [stakeholder-usability.md](stakeholder-usability.md)
  (also listed live above — its contract audit is dated),
  [outreach.md](outreach.md) (drafts go stale; refresh before sending)
- **Research spikes:** [wayback-spike.md](wayback-spike.md),
  [phase0-findings.md](phase0-findings.md), [onchain-plan.md](onchain-plan.md),
  [ens-claim-path.md](ens-claim-path.md), [tapeout-accelerate.md](tapeout-accelerate.md)
- **Anna programme records:** [anna-ecosystem.md](anna-ecosystem.md),
  [anna-watchlist.md](anna-watchlist.md), [anna-releases.md](anna-releases.md),
  [anna-release-checklist.md](anna-release-checklist.md),
  [anna-review-reply-2026-12-11.md](anna-review-reply-2026-12-11.md)
- **Superseded plans:** [plan.md](plan.md) (sprint-era delivery plan;
  current state lives in the canonical docs above and README Status)
