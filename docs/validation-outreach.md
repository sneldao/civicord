# Validation outreach pack

Purpose: test the roadmap with people who have felt the underlying workflow
pain, not with people politely reacting to a demo. The unit of learning is a
remembered incident: what happened, what the person did next, where the
workflow broke, and what evidence would have changed the outcome.

Do not ask “would you use this?” as the primary question. Show the smallest
relevant surface only after the incident story is clear.

## Shared interview spine

1. Tell me about the last time a campaign page, link, record or claim caused
   you a problem.
2. What did you need to decide or produce?
3. What exactly did you do next?
4. What did you use as evidence?
5. Where did that evidence fail: provenance, timing, context, coverage,
   citation, permissions or trust?
6. Who else had to believe it?
7. What would have been too risky to publish or forward?
8. What would you expect this record *not* to know?

## 1. Local democracy reporter or small-newsroom editor

**Recruit through:** local democracy reporting networks, Patchwork-style
communities, regional editors, Court/local-government reporters.

**Incident prompt:** a campaign changed or removed wording, a screenshot was
circulated, or an archive link was challenged before publication.

**Show:** one candidate `#evidence-pack` section, not the homepage.

**Test tasks:**

- Find the exact before/after wording.
- Identify what is *not* established.
- Copy enough evidence for an editor query in under two minutes.

**Adoption signal:** they would paste the pack into a real notes or legal/pre-
publication workflow without reformatting it.

**Disconfirming signal:** they still need a full-page archive replay, exact
edit timestamps or a screenshot before an editor will rely on it.

## 2. Fact-checker or verification researcher

**Recruit through:** Full Fact/Africa Check-style networks, verification
mailing lists, OSINT researchers who write public corrections.

**Incident prompt:** a supposed deletion turned out to be a redesign, or two
captures could not establish when/why wording changed.

**Show:** before/after pair plus the wording caveats and source digests.

**Test tasks:**

- Explain the evidence back in their own words.
- Identify the difference between homepage absence and deletion.
- Decide whether the evidence is strong enough to cite.

**Adoption signal:** they trust the caveats because they reduce rewrite work,
not because the interface sounds certain.

**Disconfirming signal:** “not found” is read as “deleted” despite the copy.

## 3. Roster steward, election observer or civic-data volunteer

**Recruit through:** Democracy Club/Campaign Lab-adjacent volunteers,
election-observation technologists, transparency data maintainers.

**Incident prompt:** too many campaign links to manually recheck before a
deadline.

**Show:** `/watch` worst-first queue, one evidence event and the steward
triage controls. Do not lead with the map.

**Test tasks:**

- Choose the first three rows they would act on.
- Classify one row as uncertain, routine, false positive or lead.
- Say what alert or export they would need weekly.

**Adoption signal:** they describe a recurring weekly/monthly workflow and can
name the next operational action.

**Disconfirming signal:** the queue is interesting once but does not change
what they would do.

## 4. Researcher or digital archivist

**Recruit through:** web-archive researchers, political-data researchers,
library web archiving communities.

**Incident prompt:** a dead URL, incomplete Wayback replay or missing coverage
denominator made analysis irreproducible.

**Show:** `/research` and one release manifest, not the visual archive.

**Test tasks:**

- Identify which exact artifact and hash they would cite.
- Explain the denominator limitation.
- Name the schema/coverage field their analysis would need.

**Adoption signal:** they can reproduce a small analysis from the release
without scraping HTML.

**Disconfirming signal:** they need raw captured pages or rights metadata the
release cannot legally provide.

## 5. Candidate, campaign agent or digital staffer

**Recruit through:** former agents, party digital staff, candidate support
networks. Include people with no incentive to preserve embarrassing history.

**Incident prompt:** a false, misattributed, outdated or impersonating web
record caused a problem.

**Show:** `/correct`, then the public decision states on a record.

**Test tasks:**

- Submit a correction without mistaking it for an edit.
- Explain what “accepted” does and does not mean.
- Identify what evidence a reviewer would need.

**Adoption signal:** they accept the bargain — corrections and context yes,
erasure no — and would still use it.

**Disconfirming signal:** they expect takedown, private adjudication or
control over the historical record.

## 6. Kenyan voter, organiser or diaspora donor

**Recruit through:** Kenyan civic/community organisers, diaspora groups,
consumer-protection or digital-literacy networks. Compensate participants;
do not recruit only politically engaged power users.

**Incident prompt:** a forwarded campaign or donation link, Paybill detail,
screenshot or WhatsApp message created uncertainty.

**Show:** only `/kenya` link check. Test English and the Kiswahili warning
copy; do not describe the answer in advance.

**Test tasks:**

- Paste a message and explain the verdict back.
- Say what they would do before paying.
- Identify what “not on our list” does *not* mean.
- Share the safety note without exposing who sent the original message.

**Adoption signal:** they can independently state that the checker verifies
provenance of an address, not legitimacy of the payment or truth of a claim.

**Disconfirming signal:** confirmed is interpreted as “safe to pay”, or
unlisted is interpreted as “fake”.

## Evidence order for outreach

Use the smallest relevant surface:

1. Reporter/fact-checker → evidence pack.
2. Steward/observer → Watchroom queue and triage.
3. Researcher/archivist → release manifest.
4. Candidate/agent → correction lifecycle.
5. Kenyan participant → payment-aware link check.

Do not show every surface to every person. Feature tours measure interface
comprehension, not adoption.

## What to record

For each conversation, capture:

- role and context, not unnecessary personal identity;
- the incident in their words;
- current tool/workaround;
- evidence they trusted and why;
- exact point of failure;
- whether the product changed a decision;
- language that confused them;
- any overclaim they noticed;
- whether they would use it again within a named time window;
- one quote we may or may not publish.

## Decision rules

- If reporters cannot use the evidence pack without manual assembly, iterate
  the pack before adding more feeds.
- If stewards cannot name a next action, do not build notifications yet.
- If researchers cannot cite artifacts correctly, fix schema/manifest design
  before expanding the dataset.
- If candidates read correction as erasure, strengthen the public lifecycle
  before recruiting them.
- If Kenyan participants read confirmed as payment-safe, narrow the verdict
  and payment copy before any launch.
