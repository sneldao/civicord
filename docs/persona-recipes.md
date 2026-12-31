# Persona recipes — get value in 30 seconds to 2 minutes

No setup. No login. Human browsing is free. Each recipe ends in something you can keep: a link, a citation, a CSV, or a queued request.

## Public — check your seat (30 seconds)

1. Go to `/` → type a seat (“Leeds Central”) or candidate (“Farage”) in hero search.
2. Open `/constituencies/[slug]` — read `n of m sites responding` + party breakdown + worst-first “unreachable or needing review” watchlist.
3. Share: seat page URL, or `Browse filtered archive` (`/browse?constituency=[slug]`) for the rows behind it.

Plain-English rule: `live` = HTTP success at audit, not proof content survived. Every seat shows `last-checked` date. If something looks wrong, `/correct` explains how to propose a sourced correction and follow the public review decision.

## Journalist — citable lead in 60 seconds

1. Go to `/journalists` — pick one of Three pre-filtered leads (surname-absent, unreachable, transformed).
2. Open the filtered archive (`?change=` / `?sig=`) → `Copy filtered link` for the exact view you saw.
3. Open a record → `Copy citation` (candidate, URL, audit date, observed outcome) → check `/methodology` for what you can and cannot claim.

Worked starters: Dawn Furness record shows HTTP 200 landing on a domain-sale page; largest redirect cluster is listed on the same page.

## Website steward — week's work in 2 minutes

1. Go to `/steward` — groups are worst-first: Sites that no longer resolve → parked/for-sale → surname-absent (review needed) → redirected → material content change → disappeared claims.
2. Per group: `Export CSV (n rows)` or `Copy as table` for chat/email; top parties/seats chips link to the same rows in `/browse`.
3. Act: nudge candidate, fix record, flag unreachable site. Caveats (“outage looks like removal”, “redirect intent unread”) are on each group — quote them.

Website monitoring rebuilds from every audit pass; its age is the data's age.

## Candidate / agent — fix your record in 2 minutes

1. Open your `/candidates/[id]` record → `Propose a correction` (`#correction`): what is wrong + what it should say + source URL a reviewer can open. Minimum 20 chars each; contact optional.
2. Or `Is this your record?` (`#claim`): name + email (never published) + role + how a reviewer verifies you (campaign-domain email, link on live site, Democracy Club profile).
3. What happens: queued for a person to review. Nothing changes silently. Track in `Review status` on the same section + public decisions log at `/review` (`#review-decisions`). Accepted corrections apply in the next publish cycle. See `/methodology#verified`.

If the review queue is unreachable the request stays on-device only — stated in UI, never silent.

## Researcher — bulk + stable IDs

1. Browse: `/browse?q=&party=&status=&constituency=&change=&sig=` — every filter is a shareable permalink. `Copy filtered link` included.
2. API (static, free): `GET /api/summary` → `GET /api/constituencies/[slug].json` (same numbers as seat pages; Bazantic meters `?constituency=` per query for agents only).
3. IDs: Democracy Club person IDs stable forever; citations include audit date + methodology version. Dataset CC-BY with credit (Campaign Lab April 2025 + Civicord). Raw scrape text reusable with credit.

## Campaigner (during campaign)

Same seat page as public, different question: “digital picture in this constituency?” Party-by-party response classes + gone/erroring/suspect watchlist + biggest claim losses (`deleted_count`, same number as record pages) + one-line `curl` exit for the seat JSON. Copy is party-neutral by design.
