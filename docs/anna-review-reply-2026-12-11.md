Subject: Civicord v0.3.3 — both review findings fixed (repro + cause)

Hello Anna review team,

Thank you for the v0.3.2 review. Both findings were real defects on our
side, both are fixed in **v0.3.3**, now submitted for review
(pending_review, app_id 1104, version_id 3393).

## What you saw, and why

**1. Watchlist stored nothing — "The page could not be fetched".**

We reproduced this with your exact steps:

- Watchlist → pin `https://civicord.pages.dev/constituencies/exeter/`
- Watchlist → pin `https://example.com/`

Both failed with the same copy, and nothing was stored.

Cause: our fetch adapter read the host response under the wrong key. The
production `web.fetch` contract is

    web.fetch({urls, max_chars?, timeout_ms?})
      → {pages: [{url, ok, final_url, title, content, truncated, error}],
         quota_consumed}

but v0.3.2 looked for a `results` array (the search shape), then at
top-level `content`/`text` fields. Neither exists on `{pages}`, so every
*successful* fetch resolved to "no readable text", which we collapsed to
a generic fetch failure. It was not the sites: the Exeter record returns
HTTP 200 and 21 KB of HTML.

Why our "live verification" missed it: on our account the call was
refused at the service-quota gate before any success came back, so the
success path never ran. Worse, our test fake encoded the same wrong
assumption (`{result:{results:[{text}]}}`), so 45 green tests agreed with
the bug. That is the part we are most unhappy about.

**2. Ask showed unrelated seats for a no-match query.**

Reproduced with your query:

- Ask: "What did the audit record for QA nonexistent constituency 9438?"

The shortlist correctly returned zero matches, and then the app rendered
the first 12 seats in index order under "Which seat did you mean?" —
St Ives, Camborne and Redruth, and the rest. That fallback was
deliberate code, and it was wrong: an empty result is a no-match, not a
prompt to pick something unrelated.

## What changed in v0.3.3

- **Fetch adapter.** Normalizes the production `{pages:[…]}` shape (and
  still tolerates older shapes). Per-page errors now map to their own
  honest message — `HTTP_4xx/5xx`, `SSRF_BLOCKED`, `TIMEOUT`,
  `UNSUPPORTED_CONTENT_TYPE`, `TOO_LARGE`, `TOO_MANY_REDIRECTS`,
  `TRANSPORT_ERROR`, `PARSE_FAILED` — each with *Try again* and *Open the
  page* recovery, and each states that nothing was stored. Requests ask
  for the full 32 KB pin cap with a 45 s timeout.
- **Own records pin without the network.** `civicord.pages.dev/constituencies/<slug>`
  (http/https, any case, trailing slash) falls back to the bundled
  committed snapshot if the live fetch is refused. It is stored with
  `via:"bundle"` and the status line says plainly that it is the
  committed record and why the live fetch failed — it is never presented
  as a live fetch.
- **Explicit no-match state.** The app now says "No record matches that
  question", names the query, states the ledger's scope (650 UK
  constituencies, 2024 general election), and offers *Browse the ledger*,
  *Ask differently*, and *Pin a public page instead*. Zero seat buttons
  are rendered. When the model declines to route, the shortlist is
  labelled "options, not matches" rather than presented as matching.
- **Tests.** The fake host now mirrors the production wire shape (with a
  comment warning not to change it back). Your two URLs and your exact
  query are regression tests, plus per-error-code and bundle-fallback
  tests: 64 tests + 19 smoke checks green, `anna-app validate --strict`
  passes. We also corrected the v0.3.2 documentation claim that the
  response contract had been confirmed — it had not.

## Verified before submitting

Ran in the local harness against the production wire shape:

- Pin `…/constituencies/exeter/` → **31 sentences** stored, baseline
  card rendered.
- *Check now* → one fetch, deterministic diff, "no change found".
- Pin `https://example.com/` → failed with the specific network/DNS
  reason and showed *Try again* / *Open the page* (this reflected our
  test machine's DNS, not the site).
- Your synthetic query → explicit no-match panel, zero seats.

## Your two open questions

- **"Why did the fetch fail?"** Answered above; it was our response
  parsing, not the pages or the host.
- **"Copy unconfirmed."** We have not been able to reproduce your exact
  rendered copy for the no-match panel on the production host yet, since
  the new version is awaiting review. If it is useful, we can provide
  screenshots of both flows from the harness, or re-check any copy in
  your browser once v0.3.3 is live.

Happy to provide anything else that helps the re-review.

Best,
[your name]
Civicord
