# Anna releases

| Version | Date | app.json | version_id | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| v0.3.4 | 2026-12-11 | 0.3.4 | 3394 | pending_review | Hardening batch: contract sentinel + recorded wire fixtures, savePins throws on bound exceed, copy coverage for all FETCH_ERROR_CODES, fuzz matrix, integrity checks, 8 listing captures (watchlist + no-match). No seat/contract changes. |
| v0.3.3 | 2026-12-11 | 0.3.3 | 3393 | pending_review | Review round 2: production `{pages}` adapter, explicit no-match, bundled fallback for own record URLs. Fixes round-1 asks (Exeter pin, example.com pin, synthetic query). |
| v0.3.2 | 2026-12-01 | 0.3.2 | — | reviewed (round 1, changes requested) | Spoke the right request shape but read the wrong response shape (`{results}` vs `{pages}`); quota hid the success path. |
| v0.3.1 | — | 0.3.1 | — | superseded | Corrupted-merge fix (watchlist pasted inside `wire()` + stray `boot()`). |
| v0.3.0 | — | 0.3.0 | — | superseded | Watchlist launch (pins/checks/citations). |
| v0.2.x | — | 0.2.x | — | superseded | Mention-first rebuild + AI live-check grounding gate. |

Tag cuts with `git tag anna-vX.Y.Z` after `submit-review` confirms the candidate version.
