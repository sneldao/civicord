# Ops Runbook (internal)

Infrastructure and deployment notes for Civicord. This doc is **internal** —
it's safe to commit (no secrets), but unlike `architecture.md` /
`onchain-plan.md` it documents *how we run* the project rather than what it is.

Last updated: 2026-12-31 UTC — **public evidence workflows and production
steward writes deployed**. Canonical Cloudflare Pages deployment
`c7fc1b9b.civicord.pages.dev` (source commit `3d90738`; feature chain
`a1bb8f1`, `4e09f16`, `d2e69ce`, `3d90738`), built in the retained Daytona
verification sandbox with `PUBLIC_CONVEX_URL=…fleet-barracuda-329…` and
deployed manually with wrangler 4.177.0 after a `wrangler whoami` check for
`ungethe@gmail.com` / `e7383c0c…`. Final pre-deploy verification: astro check
0 errors, 108/108 focused tests, 5,419 pages, 150,170 internal links with 0
broken, OG 0/650 missing and API 0 missing. CI was green for every commit in
the chain. Live HTTP verification passed 21/21 checks: homepage navigation,
candidate evidence pack, `/research/`, `/methodology/`, `/kenya/`, `/watch/`,
`/journalists/`, global/candidate/seat RSS feeds, election-calendar API,
research index/manifest/artifact routes with the artifact SHA-256 matching
the manifest, correction request/decision APIs, production WorkOS login
redirect, and Cloudflare's expected 308s for extensionless page routes.
Browser verification passed evidence-pack copy, Kenya payment warnings in
English and Kiswahili, Watchroom live pagination/search, signed-in steward
controls, revisioned public activity, and no horizontal overflow at 1440px or
390px on the checked surfaces.

Convex production `fleet-barracuda-329` was redeployed with steward tables,
public triage reads, steward-gated `setReviewState`, revision history and
seat management. Cloudflare Pages has the production WorkOS AuthKit secrets
(no secret values in repo); `convex.json` declares the production redirect,
CORS and homepage. The operator signed in through WorkOS as
`papaandthejimjams@gmail.com`; the active maintainer row is bound to WorkOS
subject `user_01MB74NHV2AHDBEXSYBPWF0VHF`. The first production steward write
on Alan Cook row `109131:daddd4da30b8` saved publicly as revision 1
(`waiting-recheck` / `uncertain` / `repeat-fetch`), appeared in public
activity, and remained visible to unauthenticated public queries. Token
refresh was verified: after the short-lived access token aged out,
`/api/auth/token` returned a fresh token and updated the sealed HttpOnly
session cookie. The earlier unverified `thepapajams@gmail.com` invite is
inactive. The production AuthKit JWT template now includes `email`,
`email_verified` and `name`; the `email` claim was observed in a refreshed
production access token. Future maintainer-seeded email invites can therefore
use the self-claim path. Internal `stewards:upsertSteward` remains the repair
and manual-binding path; rerunning it also removes unbound duplicate invite
scaffolding while preserving the subject-bound row used by review history.
`thepapajams@gmail.com` remains the Convex team/login context, distinct from
the WorkOS steward email.

The deployed static artifact is `frontend/dist` locally (about 185MB). The
Daytona sandbox used for final verification (`civicord-roadmap-check`) and
the accidental short-lived verification sandbox were both deleted after use;
the temporary prior `dist` backup was removed. Cloudflare Pages still returns
308 to the trailing-slash form for extensionless page routes, unlike local
Astro preview — use trailing slashes or follow redirects when smoke-testing
production.

Prior same day: `3e2c3a32` — **public wayfinding and correction-journey
coherence pass deployed**. Canonical Cloudflare Pages deployment
`3e2c3a32.civicord.pages.dev` (source commit `a7ad9eb`), built in Daytona
with `PUBLIC_CONVEX_URL=…fleet-barracuda-329…` and deployed manually with
wrangler 4.177.0 after a `wrangler whoami` check for `ungethe@gmail.com` /
`e7383c0c…`. Pre-deploy: astro check 0 errors, 5,418 pages, 144,087 internal
links with 0 broken, OG 0/650 missing, API 0 missing; final CI green with
26/26 smoke checks. Live-verified on `https://civicord.pages.dev`: homepage
six-destination navigation and task routing, `/correct/`, `/review/` with the
maintainer disclosure, `/browse/` including a `?sig=transformed` deep link,
candidate record `41763`, `/kenya/`, `/uk/`, `/themes/`,
`/api/corrections?all=1`, `/api/corrections/decisions`,
`/api/summary.json`, `/api/candidates/41763.json`, `/search-index.json`,
constituency OG and `robots.txt`; mobile checks at 390px found no horizontal
overflow, the first Browse result around y=628 and Kenya's link check before
the map. The deployed Watchroom bundle references production Convex.
Cloudflare Pages returns 308 to the trailing-slash form for extensionless
page routes, unlike local Astro preview — use trailing slashes or follow
redirects when smoke-testing production.

Prior same day: `1dc326ea` — **evidence-led homepage deployed**
(source commit `d3f25e9`). Pre-deploy: 5,417 pages and 108,533 internal
links with 0 broken. Live-verified: homepage headline/search/exhibit/coverage
markers, `/about/`, `/uk/`, `/methodology/`, candidate records `41763` and
`55924`, `/browse/`, `/watch/`, `/api/summary.json`,
`/api/candidates/41763.json`, `/search-index.json`, constituency OG and
`robots.txt`.

Prior: 2026-12-30 UTC — `c1650331` — **landing polish deployed**
(source commit `021d198`), built locally and deployed manually with
wrangler 4.172.1 after a `wrangler whoami` check; live-verified: homepage
`audit-strip` present, candidates persona card routes to `/claim`,
`hero-instrument` gone, 200 on `/`.

Prior same day: `86c80889` — **experience-canon migration deployed**
(commits `e9dcd36` hub grammar, `2f71df9` mechanics kit, `96c4d85` /uk
pilot, `256ebde` records + utilities); live-verified `/uk/` hub board,
candidate/seat record figures, utility kickers, `/kenya`,
`/api/summary.json`. Note the deploy lag this creates: pushes to `main`
do not go live until someone runs the deploy below — the 2026-12-15
Watchroom deployment stayed canonical for two weeks.

Prior: 2026-12-15 UTC — **Watchroom production deployed** (`d4dcf52d`,
built in Daytona with `PUBLIC_CONVEX_URL=…fleet-barracuda-329…`; `/watch`
verified against production Convex: live index, artifact hash verified,
60 → 120 pagination, 34-row domain-signal filter, no overflow; Convex
import skipped all 598 rows with zero conflicts).
Prior: 2026-11-30 UTC — campaign lens + claim acceptance flow deployed
(`8c1e26c8`, manual `wrangler pages deploy dist` after `8d09c17`/`276a56f`;
verified live: `campaign-lens` on seat pages, `?personId=` filter on
`/api/corrections/decisions` returns 200 with an empty log — prod KV fresh);
prior 2026-11-26 — canonical frontend redeployed (`b20692a7`)
with the evidence-led UX redesign (audit anatomy, research context, seat
dossiers, candidate autopsies and compressed TapeOut verification); prior
2026-11-26 — `979b8859` shipped the first TapeOut mirror panel; prior
2026-11-25 — TapeOut/DeWEB operations
cross-links added; prior 2026-11-16 — claim-review endpoints deployed
(`4a4ce5af`, manual `wrangler pages deploy dist`; `/api/corrections?all=1`
and `/api/corrections/decisions` 200; `REVIEW_TOKEN` is set and the
`decide` gate is live); earlier 2026-09-12 — change-feed signals +
Wayback significance spike
live (`content_diffs.json`, browse `?sig=`, candidate Content chronology);
prior 2026-09-11 23:45 — gateway **LIVE** (`civicord-aieyq.bazgateway.com`,
marketplace *Pending verification*), OG deeds live, worker alias for
extensionless `/api/*` shipped (`68950dd3`); landing **reframed region-agnostic**
and deployed (`c1804fad`); subgraph **v0.0.3 deployed** (`QmUcjfa4x4…`).

## Adjacent runbooks

TapeOut/X Layer DeWEB mirror operations — owner-key handling, verification
commands, evidence-update policy and submission gates — are in
[tapeout-operations.md](tapeout-operations.md). Public mirror verification
documentation is [deweb-mirror.md](deweb-mirror.md).

## Hosting topology

| Layer | Service | Notes |
| --- | --- | --- |
| Frontend (5,419 pages incl. candidate reply pages + API JSON + 650 OG SVGs) | Cloudflare Pages — project `civicord` | Live at https://civicord.pages.dev; **deployed manually** from `frontend/dist` with `wrangler pages deploy` after a Daytona build (see below). Current deployment: `c7fc1b9b` (2026-12-31, public evidence workflows + steward auth; prior `3e2c3a32` = public wayfinding/corrections coherence) |
| Data snapshots | Cloudflare R2 — bucket `civicord-data` (account e738) | Served same-origin at `/data/*` by `frontend/public/_worker.js` (5-min cache) |
| Legacy/unused | Vercel (`civicord.vercel.app`) | `vercel.json` still present; superseded by Pages — delete when confident |
| Future | VPS available for pipeline cron + FastAPI search API | Not yet used |

## Audit vantage point + snapshot gotchas (2026-10-22 — READ BEFORE NEXT REFRESH)

Two traps found deploying the October refresh:

1. **`build-data.mjs` remote-fetch clobbers a merged snapshot.** With no pipeline
   CSVs it fetches `civicord.pages.dev/data/candidates.json` — i.e., the *old*
   production snapshot — over the just-merged local file. After merging a
   refresh PR: `git checkout -- frontend/src/data/` (or run the pipeline steps
   individually) BEFORE `npm run build`.
2. **CI audits measure datacenter IP reputation, not decay.** The Oct 22 run
   flipped 374 sites live→error; 304 were 403 and 29 were 429 — Cloudflare/WAF
   answers to the GitHub Actions runner IP. All sampled "dead" sites return 200
   to a browser from a residential connection. True October decay is likely
   ~10–30 sites. The October snapshot was **reverted**; do not re-publish a CI
   audit until `civicord audit` sends a browser User-Agent or runs from a
   residential vantage (fix the workflow or run the audit locally and push the
   CSVs). See [cadence.md](cadence.md). The audit now classifies 403/429 as
   `inconclusive_blocked` (unverifiable, never counted as gone) and sends a
   browser User-Agent. To re-check blocked rows through Bright Data, set
   `HTTPS_PROXY`/`HTTP_PROXY` on the audit command — httpx picks them up via
   `trust_env`, no code change needed. Bright Data format:
   `http://brd-customer-<id>-zone-residential:<pass>@brd.superproxy.io:22225`
   — set as the `CIVICORD_PROXY` repo secret to re-check blocked rows in CI
   (`civicord audit --status inconclusive_blocked`, which merges results back
   into `audit_liveness.csv` in place), or pass `--proxy` locally.
   Residential re-check of the 374 October flips (2026-10-22, local run):
   **330 still live (200)**, 20 still 403 (genuinely inconclusive), ~24
   genuinely dead — true October decay ≈ 44 sites, not 374. Bright Data
   creds live in `BRIGHTDATA_USER`/`BRIGHTDATA_PASS` env (local) + macOS
   Keychain `civicord-brightdata`; the Proxy Manager server address is in
   the user's Bright Data welcome email — not yet wired to CI.

## Cloudflare accounts — READ THIS FIRST

Two accounts are involved, and wrangler's default behavior burned us once
already:

- **`e7383c0c7474c8f61cc06598eeb134a0`** (`ungethe@gmail.com`) — the Civicord
  account. Owns the Pages project and `civicord-data` R2.
- **`ff315ddd5317cb560f09b5e51fe8252f`** — a second account on the same login,
  used for Workers AI (key historically exported in `~/.zshrc`, now commented
  out).

**Gotcha (verified 2026-09-09):** wrangler's OAuth login covers *both*
accounts, and its `r2 object` operations target the wrong one — with no
`CLOUDFLARE_ACCOUNT_ID` they default to `ff315ddd`, and **even with
`account_id` pinned in `wrangler.toml`, object puts land in the wrong
account**. Objects uploaded this way are invisible to the Pages worker and to
REST listings of the e738 bucket. Verified with round-trip probes.

**Rules:**

0. Before any Pages deploy, run `wrangler whoami`. If it shows any account other
   than `ungethe@gmail.com` / `e7383c0c7474c8f61cc06598eeb134a0` — for example
   the `thepapajams` / `e429caf3…` account seen on 2026-12-15 — stop and
   re-login. Do not attempt the deploy “to see what happens”.
1. **Do not use `wrangler r2 object put/get/delete` for snapshot uploads.**
   Use `scripts/upload_snapshot.sh` (REST API with wrangler's OAuth token —
   verified correct end-to-end against the live worker):
   ```bash
   scripts/upload_snapshot.sh frontend/src/data/candidates.json candidates.json
   ```
2. Do **not** re-add `CLOUDFLARE_API_KEY` / `CLOUDFLARE_BASE_URL` to
   `~/.zshrc` — the AI-scoped key caused `Authentication error [code: 10000]`
   on every non-AI endpoint and overrode wrangler's OAuth. If needed for
   Workers AI, scope it to a project `.env`.
3. The OAuth token can do REST object get/put/delete but **cannot** create or
   delete *buckets*, nor touch objects in the ff315ddd account (403). Bucket
   create/delete: use the dashboard.
4. A stray, now-empty `civicord-data` bucket still exists in ff315ddd (plus a
   stray `pin-test-3.txt` probe object) — delete from the dashboard when
   convenient.

## ENS publish runbook (two-phase resume)

State as of 2026-09-09 21:30 BST: **registers ~2,375/2,375** (all labels now
resolve — audited via `getResolver(label)` over the manifest), **records
~50% on-chain before the evening fixes** (every-50th sample: 50% `url` match
before `decode_string` was corrected; post-fix the resume check now honestly
skips ~1,180 already-written candidates). Deployer at **~2.15 ETH** (Alchemy
primary, pending pool drained, `0xfa10…E0eC` — see `docs/onchain-plan.md` for
the full audit and tonight's bugfixes).

**Top-up address (deployer/gas payer):** `0xfa104deA24CbC347100adE461883403bdd79E0eC`
(the matching private key lives **outside this repo** — its location is
deliberately not documented here; see the operator's local secret store).

**Review token (added + SET 2026-11-16):** `POST /api/corrections/decide` is
gated by a `REVIEW_TOKEN` Pages secret — **set** via
`wrangler pages secret put REVIEW_TOKEN --project-name civicord` (echo |
stdin). Env vars bind at deploy time, so a `pages deploy` was needed before
the gate went live — verified: wrong token → 401, right token → reaches
validation. Token also lives at `frontend/.dev.vars` + `frontend/.env`
(`CIVICORD_REVIEW_TOKEN`, both gitignored, chmod 600) and in the operator's
secret store.

**`grant.py` verified on Sepolia (2026-11-16):** grant → delegate
`0x892A…843b` (eac-delegate.key) could simulate `setText` on
`vnd.civicord.corrections`, `url` still reverted (key-scoping holds);
revoke → the same simulation reverts. Grant `0x598e…948c`, revoke
`0xe0c7…de2f`; no roles left behind.

**RPC setup (updated tonight):** `scripts/publish/ensv2.py` now derives
`RPC_URL` from repo-root `.env:ALCHEMY_KEY` (with `publicnode` as fallback)
via `_resolve_rpc_endpoints()`. `call()` and `blast_send()` share that
resolution — no more `call()` silently hitting publicnode while writes go to
Alchemy. Pre-commit blocks real keys: `.env` is `chmod 600` + gitignored, only
a `your-alchemy-api-key-here` placeholder lives in `.env.example`. The wrapper
**must** run with `RPC_URL`/`RPC_FALLBACKS` unset so `.env` is the source of
truth.

**Phase 1 — registers (~0.55 ETH @ 1 gwei; run when balance ≥ 0.7 ETH):**
```bash
cd /Users/udingethe/dev/civicord   # not Dev — lowercase on this host
unset RPC_URL RPC_FALLBACKS        # force .env:ALCHEMY_KEY -> eth-sepolia.g.alchemy.com
# export PK from your local secret store; never from the repo
# PK=$(cat $HOME/.config/civicord/sepolia.key)  # example location
nohup python -u scripts/publish/publish.py --blast --register-only \
  >> /tmp/records-blast.log 2>&1 &
```

**Phase 2 — records for all 2,375 (~2.1 Ggas ≈ 2.1 ETH @ 1 gwei; run when
balance ≥ 2.5 ETH, or wait for gas < 0.3 gwei):**
```bash
unset RPC_URL RPC_FALLBACKS
export PK="$DEPLOYER_SEPOLIA_PK"
nohup python -u scripts/publish/publish.py --blast --records-only \
  >> /tmp/records-blast.log 2>&1 &
# wrapper with 12 attempts + drain: /tmp/recordsloop.sh (see below) — must be python -u for unbuffered logging
```

Fully idempotent: registers skip when `getResolver(label) != 0`, records skip
when the on-chain `url` already matches (fixed tonight — `decode_string` was
reading the wrong ABI word, so every pass re-wrote all 7k `setText` txs).
Manifest rows are written for every candidate (including skips) — the frontend's
Public Record blocks read from it. **Critical fix:** the run now fails fast if
*any* batch fails (previously it printed `Wrote 2375 rows` + `RECORDS DONE`
with 0 successful writes and exited 0).

**Current wrapper (`/tmp/recordsloop.sh`):** unsets `RPC_URL`, reads
`$HOME/.config/civicord/sepolia.key`, loops 12× `python -u publish.py --blast
--records-only`, and drains the mempool (`pending == latest`) between attempts
so the next pass starts from a fresh `pending` nonce instead of replaying a
stale `latest` nonce and spamming `replacement underpriced` / `nonce too low`.
`publish.py` itself starts from `get_pending_nonce()` and resyncs to the
pending pool after any partial failure within a candidate (replaces the old
`rewind-to-start_nonce` loop).

**Monitor:**
```bash
tail -f /tmp/records-blast.log
# Alchemy-aware balance + pending check (pending pool, not just tip):
python3 - <<'PY'
import os, sys
for line in open('.env'):
    if '=' in line and not line.strip().startswith('#'):
        k,v=line.strip().split('=',1); os.environ.setdefault(k,v)
sys.path.insert(0,'scripts/publish')
from ensv2 import env, _cast, get_pending_nonce
import json
s=json.loads(open('scripts/publish/.deployed.json').read());rpc=env('RPC_URL');a=s['deployer']
print(f"pending {get_pending_nonce(a,rpc)} latest {int(_cast(['nonce',a,'--rpc-url',rpc]).strip())} bal {int(_cast(['balance',a,'--rpc-url',rpc]).strip())/1e18:.6f} ETH")
PY
# quick on-chain spot check:
# cast call $RESOLVER 'text(bytes32,string)' $NODE url --rpc-url $RPC_URL
```

**After phase 2 completes:** regenerate + re-upload the frontend data snapshot
(see "Refreshing the data snapshot" above) so Public Record blocks go live.

**Optimisations applied / considered:**
- `--register-only` added so phases can be funded/run separately.
- `blast_send` fires without receipts (~50× faster); nonces tracked locally.
- Considered and rejected: skipping `vnd.civicord.person_name` records
  (frontend uses the manifest for names, but the onchain record is part of the
  product story — keep unless gas stays > 1 gwei for days).
- Considered and rejected: multicall batching (ENSv2 PermissionedResolver has
  no multicall entrypoint).

## Deploying the frontend

**Important:** `frontend/dist/` is gitignored, and `data/` (the pipeline CSVs +
GeoJSON used by `build-data.mjs` / `build-map.mjs`) is also gitignored. There is
no Cloudflare Pages Git integration that auto-builds this repository. A
commit/push to `main` does **not** make the site live — build the exact commit
(normally in Daytona with `npm run build:daytona`, so the heavy build stays off
the operator Mac), download the resulting `frontend/dist`, verify the Cloudflare
account, and run `wrangler pages deploy`.

```bash
cd frontend
# Builds remotely and downloads dist/ back into this checkout.
PUBLIC_CONVEX_URL=https://fleet-barracuda-329.convex.cloud npm run build:daytona

# If you have leftover CLOUDFLARE_API_KEY / CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_BASE_URL
# from a Workers AI key, unset them — they break Pages auth and land deploys in the
# wrong Cloudflare account (ff315ddd instead of e7383c0c…):
env -u CLOUDFLARE_API_KEY -u CLOUDFLARE_ACCOUNT_ID -u CLOUDFLARE_BASE_URL \
  npx wrangler pages deploy dist --project-name civicord --branch main
```

`wrangler` will open a browser for OAuth on first use, or you can authenticate
ahead of time with `npx wrangler login` (ensure it targets the `e7383c0c…`
account that owns the Pages project).

### Watchroom production build + Convex verification (2026-12-15)

The full Astro build is intentionally runnable in Daytona rather than on the
operator Mac. From `frontend/`:

```bash
# verify only; creates a restricted-egress ephemeral node22 sandbox
npm run verify:daytona

# verify, build and download frontend/dist back to this checkout
PUBLIC_CONVEX_URL=https://fleet-barracuda-329.convex.cloud npm run build:daytona

# optional temporary private preview; the signed URL expires and the sandbox
# has lifecycle deletion even if the script is interrupted
PUBLIC_CONVEX_URL=https://fleet-barracuda-329.convex.cloud npm run preview:daytona
```

The runner excludes `node_modules`, `dist`, local env files and pipeline bulk
before copying the workspace. It labels sandboxes, uses spot capacity when
available, applies lifecycle deletion policies, and prints a JSON verification
report. Do not commit signed preview URLs.

Convex production deployment/import, from `frontend/`:

```bash
# deploy functions/schema to the project's default production deployment
npx convex deploy --typecheck enable

# import the immutable Morning Ledger snapshot into production
npm run convex:import-evidence -- --prod
```

Production Watchroom deployment currently means
`PUBLIC_CONVEX_URL=https://fleet-barracuda-329.convex.cloud`. Convex is only
the derived operational index; `frontend/src/data/morning-ledger.json` remains
canonical. Do not put production deploy keys in the repo or shell history.

**Always rebuild before deploying.** `dist/` is a build artifact; if the
pipeline outputs (`data/out/*.csv`, `data/boundaries/ak-v5.geojson`) have
changed, an old `dist/` will still contain stale stats and the wrong on-chain
counts. After a pipeline or `onchain_manifest.csv` update, run `npm run build`
from `frontend/` so `dist/` reflects the latest `candidates.json` and map data.

### Change-feed / Wayback refresh (2026-09-12)

```bash
# From repo root (needs data/out/changes_v0.csv + pages.csv)
.venv/bin/civicord changes
.venv/bin/civicord wayback-spike --limit 310   # resume-friendly; caches HTML under data/out/
.venv/bin/civicord diff-spike                  # writes frontend/src/data/content_diffs.json + docs

cd frontend && npm run build
env -u CLOUDFLARE_API_KEY -u CLOUDFLARE_ACCOUNT_ID -u CLOUDFLARE_BASE_URL \
  npx wrangler pages deploy dist --project-name civicord --branch main
```

Commit `content_diffs.json` (compact scores only — never raw `.bin` bodies).
Browse filter: `/browse?sig=transformed`. Method: [wayback-spike.md](wayback-spike.md).

Verify after deploy (check that a new constituency page is *not* the homepage):

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://civicord.pages.dev/
curl -s -o /dev/null -w '%{http_code} %{size_download}\n' \
  https://civicord.pages.dev/data/candidates.json
curl -s https://civicord.pages.dev/constituencies/st-ives/ | grep -q 'St Ives' && echo "map page live" || echo "still serving homepage fallback"
```

## Reviewing a snapshot refresh PR

The monthly `refresh.yml` audit runs from GitHub's datacenter network, which
bot-blockers treat hostilely: hundreds of live sites come back 403 and are
recorded as `inconclusive_blocked`. **This is a vantage artifact, not decay** —
it produced the reverted October audit and closed PR #4 (December: 377 live
sites flipped to 403; every spot-checked one returned 200 from a residential
connection). Never merge a refresh PR whose blocked rows were not re-verified.

The workflow now opens such PRs as **drafts** with a warning and the counts
table. To verify and un-draft, re-check from any residential connection (home
broadband is fine — no proxy needed) in a checkout that has
`data/out/audit_liveness.csv`:

```bash
git fetch origin && git checkout refresh/YYYY-MM-DD
civicord audit --status inconclusive_blocked --content-check   # re-checks + merges in place
cd frontend && node scripts/build-data.mjs && node scripts/build-map.mjs && node scripts/build-search.mjs
git add src/data && git commit -m "Re-check blocked rows (residential vantage)" && git push
gh pr ready
```

If the checkout lacks pipeline outputs, seed them first:
`civicord download --full --large-json && civicord ingest`.

If `CIVICORD_PROXY` is ever set as a repo secret (a paid residential proxy),
the stage-2 re-check runs inside CI and PRs open verified. As of 2026-12 the
secret has never been set, so the manual pass above is the only verification path.

## Refreshing the data snapshot

After each pipeline run:

```bash
cd frontend && node scripts/build-data.mjs            # CSVs → src/data/candidates.json
scripts/upload_snapshot.sh frontend/src/data/candidates.json candidates.json
```

Do **not** use `wrangler r2 object put` for this — it writes to the wrong
account (see the Cloudflare accounts section above).

If the snapshot shape changes meaningfully, also commit the slim
`frontend/src/data/candidates.json` so fresh clones keep building (it's
excluded from the large-file/JSON pre-commit hooks — see
`.pre-commit-config.yaml`).

Data resolution order in `build-data.mjs`: pipeline CSVs in `data/out/` →
R2 snapshot at `https://civicord.pages.dev/data/candidates.json` → committed
`src/data/candidates.json`. R2 snapshot: ~2.5 MB (`candidates.json`), alias at
`civicord.pages.dev/data/candidates.json`.

## Frontend deploy state (2026-09-11 historical baseline — gateway LIVE, deeds live, worker alias shipped)

- **Built:** `frontend/dist` — `3031` html (`2375` candidates + `650` constituencies + `6` static), `+ 3,027` API json (`650` × `/api/constituencies/{slug}.json` + `/api/constituencies.json` + `/api/summary.json` + `2,375` × `/api/candidates/{id}.json`), `+ 650` OG deeds (`/og/constituencies/{slug}.svg`, 1200×630, 2.5 MB via `public/og/`), `+ openapi.yaml` — `34M`, `4342` files, sitemap `3031` html. `cd frontend && npm run build` (chain: `build-data.mjs` → `build-map.mjs` → `build-og.mjs` → `astro build`). Previously `2381` html before map.
- **Deployed:** `68950dd3` (plus `aeab68ad` / `266a570d` / `5e5ab5a0`) — `https://civicord.pages.dev` now serves extensionless `GET /api/constituencies`, `GET /api/constituencies/{slug}`, `GET /api/summary` via `frontend/public/_worker.js` rewrite (`cb09faf` — `…json` files on disk, Bazantic defines without `.json`). `?country=&region=&limit=` filtering now handled in the worker (was returning 650 unfiltered). Verified `21:30`.
- **API (static, Bazantic-metered):** `GET /api/constituencies/{slug}` is the pay-per-`?constituency=` unit (x402/MPP via Bazantic; humans still browse free at `/browse?constituency=`). `GET /api/candidates/{id}` deterministic per-candidate record (2,375 prerendered JSON; feeds WebMCP `get_candidate`; extensionless aliased in `_worker.js`). `GET /api/summary` free. `GET /og/constituencies/{slug}.svg` free deed. `GET /openapi.yaml` (277 lines) + Recipe at `gateway/recipe.md`.
- **Gateway (Bazantic — LIVE):** `https://civicord-aieyq.bazgateway.com` (custom handle — claimed, live <1 min) — also `https://3se6sbxfgjfh3fw4gjpytkcroa.bazgateway.com` (hash). Upstream `https://civicord.pages.dev`, `No auth`, Payout `0x96F3…7446` ready, `MCP Live · 5 tools` (`getConstituency`, `getConstituencyOgImage`, `getSummary`, `listConstituencies`, `info`) at `/mcp` — `claude mcp add --transport http civicord https://civicord-aieyq.bazgateway.com/mcp`. Marketplace: **Pending verification** · Published at `/services/3se6sbxfgjfh3fw4gjpytkcroa` (canonical listing). Resources: `GET /api/constituencies 100 ($0.001)` · `GET /api/constituencies/{slug} 200 ($0.002)` · `GET /api/summary 0` · `GET /og/constituencies/{slug}.svg 0` (`Price per call 0–200` mcents). Verified `21:10–21:30` — `api/summary 200` free, `api/constituencies* 402` with `x402Version:1` / `payment-required` + `www-authenticate: Payment` (correct `1000`/`2000` on Base USDC `0x8335…`), `mcp POST 200 text/event-stream`.
- **Self-hosted MCP server (`mcp/`, 2026-10-20 — local, not deployed):** `cd mcp && npm install && npm start` → `http://127.0.0.1:8787/mcp`, with a browser MCP client at `GET /` and a plain-text description at `GET /about`. Streamable HTTP, protocol `2025-11-25`, seven read-only tools, `Origin` allowlist (`ALLOWED_ORIGINS`, loopback always allowed), binds `127.0.0.1` unless `HOST` says otherwise. Contract checks: `npm run check`, run in CI as the `mcp` job. Deliberately undeployed — see [hackathons.md](hackathons.md) § Status.
- **OG:** every `/constituencies/{slug}` now has `og:image → /og/constituencies/{slug}.svg` (`summary_large_image`, 1200×630, `image/svg+xml`) + `twitter:image` — share test: paste a seat URL in Slack/X. Origin `200`, gateway `404` (resource is `0 mcents` but Fly returns `not found` — origin is canonical; documented in Recipe).
- **`ba8efa8c` (2026-09-13, commit `d6d3a01`):** visitor-polish deploy — "responding" semantics, guided homepage paths, Copy citation, `#evidence`/`#verification`/`#agent-view` deep links, results-first `/browse`. Verified live: homepage + `/candidates/5693` markers, `GET /api/ens?id=5693` live `eth_call` (Sepolia), `GET /api/summary` 200.
- **Pages deployment log:** `3e2c3a32` (current — public wayfinding/corrections coherence live, Dec 2026, commit `a7ad9eb`: six-label navigation, `/correct`, evidence-first records, progressive Browse filters, Kenya/UK orientation; 5,418 pages and 144,087 internal links with 0 broken before deploy), `1dc326ea` (evidence-led broadsheet homepage live, Dec 2026, commit `d3f25e9`: verified Georgia Gould exhibit, direct search, corrected audit denominators, About/licensing; 5,417 pages and 108,533 internal links with 0 broken before deploy), `c1650331` (landing polish), `86c80889` (experience-canon migration), `b20692a7` (evidence-led UX redesign live, Nov 2026: homepage audit anatomy/research fork, constituency dossiers, candidate address autopsies, compressed TapeOut verification; verified 5,412 pages and 93,096 internal links with 0 broken before deploy), `979b8859` (first TapeOut mirror panel live, Nov 2026), `4a4ce5af` (claim-review endpoints live, Nov 2026), `abf2f34a` (Oct snapshot live, ~49% responding; `09768d2c` had remote-fetch clobbered the merged file and was redeployed), `66caa91c` (CORRECTIONS_KV bound + `/review` queue surface), `b3efdcbc` (claim-flow MVP + exhibit homepage, commit `c506d87`, roughly 5.4k pages), `3b79fecf` (exhibit-led homepage), `b39827f2` (consistent interaction tier), `c1804fad` (region-agnostic landing), then the Sep gateway-era deploys `68950dd3`, `aeab68ad`, `266a570d`, `5e5ab5a0`. The `34M`/`4342`-file numbers in this historical section describe the Sep 11 gateway-era build, not the current reply-page build shape summarized in Hosting topology. Pre-gateway deploys were `ce51b262` / `61556895`.
- **Interaction-tier consistency (`b39827f2`, commit `c7040a4`):** ⌘K palette now on **all six** page templates (was 3), PeekSheet on candidate pages (seat hex peeks in place via `civicord:peek` event; explicit nav buttons unchanged), AgentView MCP + subgraph snippets are click-to-copy with the shared `copied ✓` feedback, kbd hints (`⌘K` / `/` / `Esc`) on index, seat, cohort + methodology pages. CSS purely additive (`+25/−0` incl. unscoped `.toolbar-hint kbd` / `.browse-hint kbd` / `.copyable`). Build `3031` html + `652` api + `650` deeds unchanged. Verified live `2026-09-12`: palette+hint on methodology/cohorts, peek on candidates, copyable + hint on seats, gateway `api/summary 200` free + metered `402` intact.
- **Landing reframe (`c1804fad`, commit `56c9436`):** mission-first hero, no-JS `Region: UK · genesis` picker, `UK · genesis` dataset badge, static decay line (`April 2025 → Sept 2026 · 64% live`), infra-homage strip (registry `0x0895…2aa9` / resolver `0x340d…ee67` / subgraph `QmUcjfa…` / gateway `civicord-aieyq`), *“Built for one election. Designed for any.”* region section → `github.com/sneldao/civicord/issues`, public-good footer. **Additive only:** `global.css` is `+189/−0` with no existing selector touched, `HalftoneHexMap.astro` copy only, no route/data/component renamed — the `?constituency=` gateway contract is unchanged. Verified `23:45`: landing `200` with all markers, `/api/summary.json` `200`, `/api/constituencies/st-ives` `200`, `/og/constituencies/st-ives.svg` `200`, `/constituencies/ynys-mon` `200`, `/browse` `200`, `/methodology` `200`, gateway `api/summary 200` free + `api/constituencies/st-ives 402` (`2000`). Verify:
  ```bash
  # origin (extensionless works via _worker.js)
  curl -s https://civicord.pages.dev/api/summary | jq .
  curl -s https://civicord.pages.dev/api/constituencies?limit=2 | jq 'length'  # now 2, worker-filtered
  curl -s https://civicord.pages.dev/api/constituencies/st-ives | jq .slug
  curl -s -o /dev/null -w '%{http_code} %{content_type}\n' https://civicord.pages.dev/og/constituencies/st-ives.svg
  # gateway (x402)
  curl -s https://civicord-aieyq.bazgateway.com/api/summary | jq .
  curl -s -o /dev/null -w '%{http_code}\n' https://civicord-aieyq.bazgateway.com/api/constituencies/st-ives  # 402 + payment-required
  curl -s https://civicord-aieyq.bazgateway.com/openapi.yaml | head
  curl -s -X POST -H 'content-type: application/json' -H 'accept: text/event-stream' \
    -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' https://civicord-aieyq.bazgateway.com/mcp | head
  ```
- **R2 snapshot:** `frontend/src/data/candidates.json` (2,412,060 bytes) uploaded via
  `scripts/upload_snapshot.sh` to `civicord-data/candidates.json` — `https://civicord.pages.dev/data/candidates.json`
  returns 200; `candidates 2375 onchain 2375` in committed JSON (manifest-driven
  — on-chain record *content* is still catching up at `p185` in the in-flight `records-only` pass, see ENS section above).

- **Gotchas hit & fixed tonight:**
  - `npx --prefix frontend wrangler pages deploy dist` fails (`ENOENT dist` / `[UNRESOLVED_ENTRY]`). Use `cd frontend && npm run build && npx wrangler pages deploy dist` (see **Deploying the frontend** above).
  - Any `CLOUDFLARE_API_KEY`/`ACCOUNT_ID`/`BASE_URL` in the shell (Workers AI key `ff315` from a prior `.zshrc`) causes `Authentication error [code: 10000]` on non-AI endpoints — the `env -u CLOUDFLARE_API_KEY -u CLOUDFLARE_ACCOUNT_ID -u CLOUDFLARE_BASE_URL` prefix is required.
  - `python -m http.server` single-threaded dies on `ClientRouter` prefetch `BrokenPipeError` (every Chromium view-transition kills the server). Fix: threaded server `socketserver.ThreadingMixIn` + `except (BrokenPipeError, ConnectionResetError): pass` in `/tmp/serve.py` and bind `0.0.0.0` for `agent-browser` (needs LAN IP `192.168.0.74:4321`, not `127.0.0.1`).
  - Bare `python scripts/publish/publish.py` buffers `>> /tmp/records-blast.log` (4K file buffering) — stall at `p1067` looked like a hang but was unflushed output. Fix: `python -u` (wrapper now `python -u publish.py --blast --records-only`).

## Agent surfaces (2026-09-12 — WebMCP + discovery)

The site is agent-first in three layers, all served from `civicord.pages.dev`:

1. **Discovery (no JS):** `/robots.txt` (allows all + sitemap pointer), `/llms.txt` (agent site guide: data model, endpoints, x402 metering, citation format), `/openapi.yaml`, `sitemap-index.xml`.
2. **Browser-agent tools (WebMCP):** `WebMCP.astro` on **all six page templates** registers six read-only tools on `document.modelContext` — `search_civicord`, `get_constituency`, `get_summary`, `get_candidate`, `filter_ledger`, `get_metered_demand` (probes the gateway's live 402 `PAYMENT-REQUIRED` — never pays). Native WebMCP (Chrome origin trial ≥149) is used when present; otherwise the **self-hosted** polyfill (`/vendor/webmcp-polyfill.iife.js`, `@mcp-b/webmcp-polyfill@5` MIT, 24 KB) is injected on demand. No third-party requests, no npm dependency, no eager load for humans.
3. **Metered API (x402):** the Bazantic gateway (see Frontend deploy state above) — MCP server at `/mcp`.

WebMCP standard: `webmachinelearning.github.io/webmcp` (W3C WG draft; Chrome+Microsoft, origin trial from Chrome 149). Tools return the same static JSON the gateway meters — nothing mocked. Build cost: `+4` files (`robots.txt`, `llms.txt`, vendor polyfill, `WebMCP` bundle 6 KB), counts otherwise unchanged (`3031+653+650`, `4348` files).

Verify:
```bash
curl -s https://civicord.pages.dev/llms.txt | head -5
curl -s https://civicord.pages.dev/robots.txt | grep -i sitemap
curl -s https://civicord.pages.dev/vendor/webmcp-polyfill.iife.js | head -c 80
# In Chrome (chrome://flags/#enable-webmcp-testing) or with the Model Context
# Tool Inspector extension: open the site → 6 tools should list.
```

## Subgraph (The Graph)

Indexing the on-chain ENSv2 `LabelRegistered`/`TextChanged` events on **sepolia**
(start block `8150000`). `npx graph` is provided by the root `package.json` dev
dependencies (`@graphprotocol/graph-cli`, `@graphprotocol/graph-ts`).

### Build

```bash
cd subgraph
npx graph codegen
npx graph build
```

Build output goes to `subgraph/build/` (ignored by `.gitignore`);
`subgraph/generated/schema.ts` is committed so the build works on a fresh clone.

### Deploy

The deploy key is cached in `~/.graph-cli.json` (set once with
`npx graph auth <DEPLOY-KEY>` if this machine is new). One-time: create the
subgraph in [Subgraph Studio](https://thegraph.com/studio/) first. The CLI's
`graph create --node https://api.studio.thegraph.com/deploy/ <name>` currently
returns `Method not found`, so the Studio UI is the only way to create it.

Once the subgraph exists in Studio:

```bash
cd subgraph
npx graph deploy --node https://api.studio.thegraph.com/deploy/ \
  --version-label v0.0.1 civicord subgraph.yaml
```

### Current status (2026-09-11 23:05)

- `npx graph build` now passes after the AS compile fix (`b725f11` + `22:40` `NodeToCandidate` entity + `Stat.save()` + lower-case hex, `23:05` `paddedHex` zero-pad for `Bytes.fromHexString`). Build: `npx graph build subgraph/subgraph.yaml -o subgraph/build`.
- Deployed to Subgraph Studio: `https://thegraph.com/studio/subgraph/civicord`
- Query endpoints: `v0.0.1` `QmTp8yuyk6GFZJKB9KckxmSzjSHQM3CBEbTatZC1VnMKpM` — **pruned** (`Not found` as of 23:00) — was `hasIndexingErrors:true` @ 11660475
- `v0.0.2` `QmQqGfVxLZ2zmHmmKu1eYDKFyVJvPdKaf6W22xJ5DYnaQn` — **faulted** (`hasIndexingErrors:true` @ 11660475) — deterministic `Bytes.fromHexString` throw: `BigInt.toHexString()` is not zero-padded (odd-length `0x...`), `TextChanged.node` `Bytes` is. Fixed in `v0.0.3` by `paddedHex()` + `personIdFromLabel` guard.
- **`v0.0.3` — LIVE, syncing:** `QmUcjfa4x4hmuJfkNLUnKHVwWBuRKj9JcXszz26oiZ3KNt` — `hasIndexingErrors:false` @ 8149999 (1 block before `startBlock` 8150000, `stat==null` until first `LabelRegistered`). ~3.5M blocks to head `11677k` (head `0xb2300b` @ 23:00), use this endpoint for the demo: `https://api.studio.thegraph.com/query/101650/civicord/v0.0.3`
- Studio metadata (description, source/website URLs, categories) saved in the
  Studio UI; not published to the decentralized network — the Studio query
  endpoint is enough for the hackathon demo.
- Verify: `curl -X POST -H 'content-type: application/json' -d '{"query":"{ _meta { block { number } deployment hasIndexingErrors } }"}' https://api.studio.thegraph.com/query/101650/civicord/v0.0.3`
- Redeployed with `npx graph deploy --node https://api.studio.thegraph.com/deploy/ --version-label v0.0.3 --output-dir subgraph/build civicord subgraph/subgraph.yaml` (deploy key in `~/.graph-cli.json`). Previous `v0.0.2` was same command with `v0.0.2`.
- **MCP header note:** Studio + Bazantic `POST /mcp` requires `Accept: application/json, text/event-stream` (not just `text/event-stream`) — `400 Accept must contain both` otherwise. Verified `23:00`: `curl -H 'accept: application/json, text/event-stream' .../mcp` → `200 text/event-stream`.

## Sizes to keep an eye on

- Raw scrape has ~72k page entries (154M chars). `build-data.mjs` caps the
  "Archived scrape" evidence at 8 pages / 120-char snippets per candidate
  (surrogate-safe clip). JSON: ~2.3MB, `dist/`: ~13MB. Loosening those caps
  has direct repo/deploy-size consequences — don't without checking.
- Committed JSON is ~2.3MB; prefer R2 for anything bigger.

## Secrets

- ENS deployer key lives **outside** the repo (see `docs/onchain-plan.md`).
- `.env`, `.deployed.json`, `.abi-cache/`, `.wrangler/` are gitignored.
- gitleaks + `detect-private-key` run in pre-commit; `.env` is `chmod 600`.
- Alchemy key in `.env` is read by the deployer; only a placeholder lives in `.env.example`.
