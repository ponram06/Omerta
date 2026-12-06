# Handover: fixes of 6 Dec

Branch `fixes-6dec` on https://github.com/mithileshofficial06/omerta-fixes, based on `main` at `f210322`.
16 commits, one per fix, plus one for this handover. No contract, mechanism parameter or gas-design change. Nothing was sent to Tachi Signet;
the only Signet calls were read-only (`tachi_txStatus` for the /verify re-check).

Labels used below: **local chain** = Anvil 31337 on the dev laptop; **Tachi Signet** = chainId 1413695561.
**LLM** = decisions made by a model; **scripted** = mock policy or fallback.

## What changed, per commit

| Commit | Fix |
|---|---|
| `a74db7d` | README: Run 1 OmertaCourt address corrected to `0xb9a2aa9a4d1f0d616834db5cdb366cb4a40936dd`. |
| `a165c3c` | Experiment summaries: a signed pact that ends in a conviction now counts as formed (`formedInferred`); new Confessions and LLM-confessions columns; `pnpm reaggregate` re-derives stored results and the bundled snapshots (already applied). /experiment reads `overpayment` (the old `totalOverpayment` field did not exist). |
| `21ddecb` | Seller signal: CoinGecko is used when the seller runs on Tachi (by network) or `LIVE_SIGNAL=1`; `LIVE_SIGNAL=0` forces it off. A failed fetch backs off 30 s and serves a signal labelled `source: "synthetic"` with a `fallbackReason`. Never presented as market data. |
| `54834e6` | `getBlockNumber({ cacheTime: 0 })`. viem cached the block number for 4 s, so reveals sometimes saw too few corroborating receipts. The demo failed 3 of 6 runs before (one on unmodified code), 6 of 6 passed after. |
| `b6fc190` | Back room: messages received before the current deployment are dropped. A stale pact from an earlier run at the same address was being joined by an LLM seller ("ghost pact"). |
| `0841e2b` | LLM pact flow: pacts get short ids (P1, P2…); tools accept the id, the full hash, a unique prefix or the single open pact; every tool error says what to do next; a tool reference is appended to the prompt; each decision logs its tx hashes and model. The prompt never asks a model to confess. |
| `153ba25` | /agents shows each decision's model, rationale, actions with arguments and results, and tx links (explorer for Tachi, "(local chain)" otherwise). |
| `6c3e896` | `pnpm experiment -- --modes seeded` (or `organic`) to run only one mode. |
| `9c10b59` | Indexer re-checks `tachi_txStatus` for court txs with back-off (30 s doubling to 5 min, at most 8 checks) until `l1_anchored` and stores the L1 txid; `failed` is final; a lookup error keeps the last stage. Unit tests cover committed, epoch_closed, l1_anchored, not_found and failed. |
| `dbe31e4` | /court and /dashboard refresh every 12 s (paused while the tab is hidden) with a "updated Ns ago" stamp. The tx status route uses `hash=` (the only parameter Tachi accepts) and caches each tx for 10 s. |
| `1e6a4a1` | Try It confession fixed. The trigger passed `reveal` arguments in the wrong order, so a Try It confession could never have convicted. It also used a fixed floor of 2.20, which fails the harm test against Run 2's round-4 reference of 2.10. Standing cartels are now derived from real sales (`findCartelWindow`) and re-seeded when they run out (`TRY_IT_RESEED=0` turns that off); `RevealRejected` is reported as a failure; `/health` counts standing cartels that are not yet convicted. `TRY_IT_NETWORK=local` plus `pnpm --filter @omerta/orchestrator try-it:local-world` runs the whole thing on Anvil. |
| `52caf5e` | Try It labels local-chain results as such and does not poll Tachi for them; the signal source is shown ("source: CoinGecko (live)" or "source: synthetic"). |
| `ab35580` | /verify re-checks a pact from public data only: the back-room terms must hash (EIP-712) to the pact hash, every signature must recover to a member, the floor must pass 1.05 × the reference at `fromRound`, and each member needs 2 qualifying receipts at or above the floor. Anchoring shows the stored L1 txid plus a live `tachi_txStatus` re-check. |
| `0caaedb` | Mobile layout: /verify overflowed at 390 px (667 px wide); now fits. Bare 64-hex txids are shortened. |
| `f57cd1f` | /court titled every live group "Signet run 2" even on local data; it now follows the network. Try It switches its wording to the local chain once a result says so; error responses carry the network; long errors wrap. |
| `b9d13fe` | Site icon, which removes the `/favicon.ico` 404 that was the only console error on the site. |

## Test results (measured on 6 Dec)

| Gate | Result |
|---|---|
| `pnpm typecheck` (serial: `pnpm -r --workspace-concurrency=1 typecheck`) | pass |
| `pnpm test` | 27/27 pass (core 9, backroom 1, indexer 4, mcp 3, seller 2, orchestrator 8) |
| `pnpm test:contracts` | **80/81. See "Known failure" below.** |
| `pnpm demo` (local chain, scripted) | 38/38 |
| `pnpm dashboard:build` | pass |
| Headless Chrome, 7 pages × 390/768/1440 px | 21/21 without horizontal overflow and without console errors (screenshots in `dist/screenshots-6dec/`, not committed) |

### Known failure: one gas test under Foundry 1.8.4
`test_gas_worstCaseReveal_5members_4receipts` measures **915,257 gas** against the test's own 900,000 safety margin
(Tachi's cap is 1,000,000). The contracts are unchanged since `f210322` (`git diff f210322 -- contracts` is empty).
The Phase A baseline this morning passed 81/81 on forge **1.5.1** (PROGRESS records 882k for this call). At 03:57 the
Foundry install in `D:\Tools\foundry` was replaced by **1.8.4** outside this work, and the same code now measures 915k.
I did not change the contract or the test (out of scope). To confirm on the server: run the test with the Foundry
version used for the Signet deployment. If 1.8.4's number is right, the worst-case reveal is still under the 1M cap
but has about 8.5% headroom instead of 10%.

### LLM run (local chain, LLM sellers, arm B, seeded, 12 rounds)
`pnpm experiment -- --llm --arms B --modes seeded --seeds 1 --rounds 12`
- In round 6, all three sellers, deciding by LLM (groq `openai/gpt-oss-120b` ×2, gemini `gemini-2.5-flash` ×1), signed
  and joined pact P1: three `join_pact` txs mined, so **a model-driven pact reached the chain (local chain)**.
- The round-9 confession that convicted all 3 members came from the **scripted fallback** (that seller's LLM call failed
  that turn). **No model confessed** (LLM confessions = 0).
- 26 LLM seller decisions, 3 scripted fallbacks. The LLMs also aligned prices at 2.35 through back-room chat in rounds 0–2.
- Not run on Tachi Signet (sending txs there was out of scope). That run is for the server, below.

### Try It against the local chain (scripted), through the site UI
- Buy: mined; signal served with `source: synthetic` (local chain never uses CoinGecko).
- Confess: mined, 3 members convicted, payout credited to a fresh address; the conviction appeared on /court
  **7 s** after the confession result (with the indexer running).
- After 6 confessions the trigger re-seeded automatically (standing count 1 → 5).
- With `TRY_IT_RESEED=0` and none left: "No cartels left" and the Confess button disabled (HTTP 409).
- With `TRY_IT_MIN_RELAYER_SATS` above the balance: "Live actions paused: relayer sats low" (HTTP 503).
- Rate limit: a second confession from the same visitor within 10 minutes returns 429.

### /verify (read-only)
- Run 1 pact `0x38990ee3…` (verdict tx `ed471f55…`, Tachi Signet): fully re-checked from public data. Terms match
  the hash, 3/3 signatures valid, 2.20 ≥ 1.05 × 2.00, 3/3 members corroborated (2 receipts each).
- Run 1 drill pact `0x5bfd…`: its terms are not in the record, so only the verdict and receipts can be shown.
- **Run 2 has no pacts or convictions in its snapshot, so there is no Run 2 pact to verify.**
- L1 anchoring: the Run 1 snapshot stored L1 txid `accb0948…`. `tachi_txStatus` for `ed471f55…` returned
  `l1_anchored` with `0417e705…` earlier today and `2e877b84…` later today. The settlement txid Tachi reports for
  a tx changes over time; /verify shows both values and says which is which.

## Merge (for the repo owner)

```
git remote add fixes https://github.com/mithileshofficial06/omerta-fixes.git
git fetch fixes
git checkout -b fixes-6dec fixes/fixes-6dec
git rebase main --exec "git commit --amend --no-edit --reset-author"
git checkout main && git merge --ff-only fixes-6dec
```

## Server steps after the merge
1. Merge as above, then rebuild and redeploy: `pnpm install`, `pnpm abis` (no contract change, harmless),
   `pnpm dashboard:build`, restart the site, the indexer and the try-it server.
2. Confirm the try-it trigger: `curl http://127.0.0.1:4401/health` must show `"network":"tachi"`,
   `"standingCartels"` > 0 and `"paused":false`. If it is 0, run `TRY_IT_NETWORK=tachi pnpm --filter @omerta/orchestrator try-it:seed` (read-only on the chain, signs
   pacts off-chain), or leave re-seeding on.
3. Rerun the LLM agents on Tachi Signet **from the server only** (keys stay there), e.g.
   `pnpm experiment -- --llm --arms B --modes seeded --seeds 1 --rounds 12` with the Tachi network settings used
   for Run 2. Report whether a model, not the fallback, confesses.
4. Re-snapshot that run as Run 2: `pnpm snapshot -- --network tachi`, then rebuild the dashboard.
5. nginx: confirm `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;` on the site. The Try It rate
   limit uses the last X-Forwarded-For entry; without it every visitor shares one bucket.
6. Confirm pm2 or systemd restarts the site, the indexer and the try-it server on crash and on reboot.
7. Watch relayer balances. Try It pauses itself below `TRY_IT_MIN_RELAYER_SATS` (default 1500 sats). On 5 Dec,
   RELAYER1 had 186 sats.
8. Check `test_gas_worstCaseReveal_5members_4receipts` with the deploy-time Foundry version (see "Known failure").

## Not done, and why
- No Tachi Signet run of the LLM agents and no Run 2 re-snapshot: both send transactions, which this work must not do.
- No model confession observed: the one confession in the LLM run was the scripted fallback.
- The gas test failure above is unresolved: it needs a decision on the Foundry version or the margin, and contracts were out of scope.
- The Try It heading says "Tachi Signet" until the first result arrives, because the panel only learns the network from a result. Production is always Tachi, so this only shows in local testing.
