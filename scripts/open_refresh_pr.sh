#!/usr/bin/env bash
# Open (or skip) the snapshot refresh PR. Called by .github/workflows/refresh.yml
# after the audit + data rebuild. Inputs via environment:
#   FULL_REFRESH   "true" when the quarterly recrawl was included
#   BLOCKED_NEW    inconclusive_blocked rows in the new snapshot (vantage_counts.py)
#   HAS_RESIDENTIAL_PROXY  job-level mirror of the proxy secret (already in env)
#
# Any snapshot with unverified blocked rows opens as a DRAFT with re-check
# instructions: datacenter vantages manufacture exactly these rows as bot-block
# artifacts (closed PR #4: 377 live sites flipped to 403, all spot-checks 200).
set -euo pipefail

git config user.name "civicord-refresh"
git config user.email "civicord-refresh@users.noreply.github.com"
# data/out + map outputs are gitignored by policy (see .gitignore);
# the committable snapshot is frontend/src/data (candidates.json etc.).
git add frontend/src/data
if git diff --cached --quiet; then
  echo "No snapshot changes — nothing to propose."
  exit 0
fi
BRANCH="refresh/$(date -u +%Y-%m-%d)"
git checkout -B "$BRANCH"  # -B: same-day re-runs reset the branch; push is force-with-lease
git commit -m "Scheduled snapshot refresh ($(date -u +%Y-%m-%d))"
git push -u origin "$BRANCH" --force-with-lease

BLOCKED="${BLOCKED_NEW:-0}"
UNVERIFIED=0
if [ -z "${HAS_RESIDENTIAL_PROXY:-}" ] && [ "$BLOCKED" != "0" ]; then UNVERIFIED=1; fi

{
  echo "Automated refresh (monthly audit$([ "${FULL_REFRESH:-false}" = "true" ] && echo " + quarterly recrawl/claimdiff"))."
  echo ""
  cat vantage-table.md
  echo ""
  if [ "$UNVERIFIED" = "1" ]; then
    cat <<WARN
> [!WARNING]
> **UNVERIFIED — do not merge yet.** The residential re-check never ran, yet this
> audit recorded ${BLOCKED} rows as inconclusive_blocked. Datacenter vantages
> produce exactly this shape as a bot-block artifact (closed PR #4: 377 live
> sites flipped to 403; every spot-checked one returned 200 from a residential
> connection).
>
> Re-check from any residential connection, then mark ready (docs/ops.md):
>
>     git checkout ${BRANCH}
>     civicord audit --status inconclusive_blocked --content-check
>     cd frontend && node scripts/build-data.mjs && node scripts/build-map.mjs && node scripts/build-search.mjs
>     git add src/data && git commit -m "Re-check blocked rows (residential vantage)" && git push
>     gh pr ready
>
> Needs data/out/audit_liveness.csv in that checkout — run
> \`civicord download --full --large-json && civicord ingest\` first if absent.
WARN
  fi
} > pr-body.md

if [ "$UNVERIFIED" = "1" ]; then
  gh pr create --draft --title "Snapshot refresh $(date -u +%Y-%m-%d)" --body-file pr-body.md
else
  gh pr create --title "Snapshot refresh $(date -u +%Y-%m-%d)" --body-file pr-body.md
fi
