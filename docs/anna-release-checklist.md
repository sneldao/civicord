# Anna release checklist — run before every cut. No cut on red.

1. Harness flows (production shapes only — see `anna/test/fixtures/wire/`)
   - [ ] Exeter record pins through `{pages}` (1 fetch, 31 sentences baseline)
   - [ ] Non-record URL refusal shows its own reason + Try again / Open recovery
   - [ ] Synthetic no-match query renders zero seat buttons
   - [ ] Quota-exhausted account shows the quota line, not "site down"
2. Automated gates
   - [ ] `cd anna && npm test` (unit + smoke, includes contract/integrity/fuzz)
   - [ ] `anna-app validate --strict`
   - [ ] Or one command: `npm run release:check` (`test` + `validate` + `publish --dry-run`)
3. Draft on the real host (the step that would have caught v0.3.2)
   - [ ] `anna-app publish` → install the `0.0.0-draft` on a quota-bearing account
   - [ ] Open the reviewer URLs on the real host: Exeter record, example.com, synthetic query
   - [ ] Screenshot the fixed flows into `anna/listing/candidate/` via `node test/capture-listing.mjs`
4. Copy freeze
   - [ ] Every user-facing refusal lives in `bundle/copy.js` (`test/copy.mjs` proves it)
   - [ ] No new inline copy in `app.js` without a copy test
5. Cut and submit
   - [ ] Bump `app.json` version once (the CLI cuts what `app.json` says)
   - [ ] `anna-app publish && anna-app submit-review` — confirm `review_candidate_version` matches
   - [ ] `git tag anna-vX.Y.Z`, append to `docs/anna-releases.md` (version, version_id, status, outcome)

Why this exists: v0.3.2 passed 45 green checks while totally broken on the
real host — the fake, the tests, and the "live verification" all shared the
same wrong `{results}` assumption, and the quota gate hid the success path.
The contract sentinel (`test/contract.mjs` + `bundle/wire.js` + fixtures)
plus step 3 above are the structural fix.
