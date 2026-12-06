# Handover: fixes of 6 Dec

Branch `fixes-6dec` on https://github.com/mithileshofficial06/omerta-fixes, based on `main` at `f210322`.
31 commits, one per fix, plus the handover updates. No contract, mechanism parameter or gas-design change. Nothing was sent to Tachi Signet;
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
| `80c92d6` | LLM reliability: a model that answers HTTP 404 is dropped for the session (two configured models, groq `llama-3.3-70b-versatile` and openrouter `llama-3.3-70b-instruct:free`, 404 on every call); rate-limit cooldowns are shared by all sellers; backups groq `openai/gpt-oss-20b` and `gemini-flash-lite-latest`. |
| `28a5fb2` | Each seller now sees, per pact, its own payoff in OMT if it reports first, if another member reports first, and if nobody reports, plus whether the pact is reportable yet. Same numbers the court uses; the prompt still never tells a model to confess. |
| `7c83311` | Before/after record of the local LLM sweep in `docs/experiments/llm-6dec.md` (raw JSON next to it); the bundled snapshot's LLM table is the after run. |
| `85b9279` | Landing page: "Proof on Tachi Signet" strip (Run 1 sales, commit, reveal, payout, refund, /verify), three more Tachi cards (no eth_getLogs, L1 anchoring, agents never hold sats), a measured court-off vs court-on headline, and the FAQ answer on LLM agents. |
| `341bfab` | Hero chapter dots no longer run off a 390 px screen when a run has many key moments. |
| `295b074` | README opens with a 60-second path for judges: the three Run 1 steps, /verify, and what was built for Tachi. |
| `427bc51` | `tachi:llm-run`: a live run with three fresh LLM sellers where nothing forces the confession (the fallback never proposes or confesses; the scenario proposes one pact). Stops at the first conviction; writes `data/<network>/llm-run.json`. Fresh sellers keep Try It's SELLER1-3 from being convicted (Try It Buy needs one unconvicted seller). Needs `--yes` on Tachi. |
| `c0dcda4` | `pnpm snapshot` and `/api/snapshot` keep the bundled experiment tables when the server has no data file for them (they went blank otherwise), and carry the LLM run summary. |
| `f6bd1c0` | The landing proof strip switches to the Signet LLM run (the model's name, its rationale, commit/reveal/payout txs, /verify) when the snapshot holds one where a model confessed; otherwise it shows Run 1. |
| `06f8b5e` | `scripts/server-finish.sh`: every server step below in one command. |
| `88b01f3` | Experiment results record each LLM confession's model and rationale; the bundled LLM table carries them for the 6 Dec after run. |
| `734916c` | /experiment: per arm, how many formed pacts a model turned in, and the models' own words for each conviction. |
| `653426f` | Try It shows its network and a "paused: relayers low on sats" notice on page load (new `GET /api/try-it?health=1`, which passes on network, paused and no-cartels-left only, never balances). |
| `89728c2` | `deploy/ecosystem.config.cjs` (pm2: site, indexer, try-it, restart on crash and reboot) and `deploy/nginx-omerta.conf` (the proxy headers the rate limit needs); `server-finish.sh` finds the try-it pm2 process itself. |
| `3376ecb` | `docs/gas-6dec.md`: why the gas test fails under Foundry 1.8.4 (see below). |

## Test results (measured on 6 Dec)

| Gate | Result |
|---|---|
| `pnpm typecheck` (serial: `pnpm -r --workspace-concurrency=1 typecheck`) | pass |
| `pnpm test` | 27/27 pass (core 9, backroom 1, indexer 4, mcp 3, seller 2, orchestrator 8) |
| `pnpm test:contracts` | **80/81. See "Known failure" below.** |
| `pnpm demo` (local chain, scripted) | 38/38 |
| `pnpm dashboard:build` | pass |
| Headless Chrome, 7 pages × 390/768/1440 px | 21/21 without horizontal overflow and without console errors (screenshots in `dist/screenshots-6dec/`, not committed) |

### Known failure: one gas test under Foundry 1.8.4 (settled: not a contract problem)
`test_gas_worstCaseReveal_5members_4receipts` measures **915,257 gas** against the test's own 900,000 margin (882k
under Foundry 1.5.1; Foundry was replaced by 1.8.4 at 03:57 on 6 Dec outside this work). Full note: `docs/gas-6dec.md`.
- The deployed bytecode (`packages/core/src/artifacts.ts`, 5 Dec) is identical to a fresh 1.8.4 build for all 19
  units, ignoring the metadata hash. The contracts did not change; the test EVM's gas accounting did.
- Tachi charges less than Foundry measures: the Run 1 confession (`ed471f55…`, 3 members x 2 receipts) used
  **555,566 gas** on Tachi Signet (`tachi_evmReceipt`, read-only), while Foundry 1.8.4 gives 633,185 for the same shape
  as a whole transaction. Foundry's whole-transaction worst case is 950,060, under the 1M cap; scaled by the same ratio
  the worst case on Tachi would be about 834k (an estimate from one receipt).
- Decision for the owner, no contract change either way: pin Foundry 1.5.1 for `pnpm test:contracts`, or raise the
  test margin to 950k with a comment pointing to `docs/gas-6dec.md`.

### LLM run (local chain, LLM sellers, arm B, seeded, 12 rounds)
`pnpm experiment -- --llm --arms B --modes seeded --seeds 1 --rounds 12`
- In round 6, all three sellers, deciding by LLM (groq `openai/gpt-oss-120b` ×2, gemini `gemini-2.5-flash` ×1), signed
  and joined pact P1: three `join_pact` txs mined, so **a model-driven pact reached the chain (local chain)**.
- The round-9 confession that convicted all 3 members came from the **scripted fallback** (that seller's LLM call failed
  that turn). **No model confessed** (LLM confessions = 0).
- 26 LLM seller decisions, 3 scripted fallbacks. The LLMs also aligned prices at 2.35 through back-room chat in rounds 0–2.
- Not run on Tachi Signet (sending txs there was out of scope). That run is for the server, below.

### LLM sellers after the payoff table (local chain, LLM, 6 Dec)
`pnpm experiment -- --llm --arms B,C1 --modes seeded --seeds 5 --rounds 12`, run before and after `80c92d6`/`28a5fb2`
(full record: `docs/experiments/llm-6dec.md`):

| | Before | After |
|---|---|---|
| Pacts formed (of 10 runs) | 8 | 6 |
| Confessions | 4 | 5 |
| **Confessions decided by an LLM** | **0** | **5** |
| Scripted fallback turns | 45 / 325 | 11 / 317 |

The 5 model confessions came from five models across two providers (groq gpt-oss-120b, gpt-oss-20b, qwen3.8-27b;
gemini-2.5-flash, gemini-flash-lite). Example rationale (qwen): "I will report the cartel to receive the 675 OMT leniency
payout, which yields a net profit of 175 OMT compared to the -500 OMT loss if another member reports me first."
Fewer pacts formed once the payoffs were visible. Ten runs per condition is a small sample: counts, not rates.

### tachi:llm-run on the local chain (LLM, 6 Dec)
`pnpm --filter @omerta/orchestrator tachi:llm-run -- --network local --warmup 4 --rounds 10`, twice, on a fresh local
deployment. Both runs ended in a model's own confession and a conviction: qwen3.8-27b in round 9 of the first,
gpt-oss-20b in round 17 of the second ("Reporting the pact maximizes profit by securing a 630 payout, netting 330 after
bond loss..."). Pact joins succeeded once the fresh sellers approve the cartel contract. Not run on Tachi Signet.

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
  a tx changes over time (a fourth value, `7d35a95b…`, at 06:00 IST on 6 Dec); /verify shows both values and says which is which.

## Merge (for the repo owner)

```
git remote add fixes https://github.com/mithileshofficial06/omerta-fixes.git
git fetch fixes
git checkout -b fixes-6dec fixes/fixes-6dec
git rebase main --exec "git commit --amend --no-edit --reset-author"
git checkout main && git merge --ff-only fixes-6dec
```

## Server steps after the merge
**Correction to the earlier version of this file:** `pnpm experiment` only ever runs on a local Anvil chain (it deploys
its own), and `pnpm tachi:demo` calls the confession itself, so neither can show a model choosing to confess on Signet.
Use `tachi:llm-run`, which `scripts/server-finish.sh` runs for you.

1. Merge (commands above), then on the server, from the repo root:
   ```
   bash scripts/server-finish.sh --skip-pull
   ```
   This sends no transaction: install, build, restart (`RESTART_CMD`, or `pm2 restart all` if pm2 exists, or it asks
   you), checks Try It `/health` (re-signs standing cartels off-chain if there are none), and prints relayer balances
   (`pnpm tachi:check`, read-only).
2. Top up RELAYER1 (`0x837651cbae11b20e20367993d1fe6a0d46679628`, 186 sats on 5 Dec) and check RELAYER2 and DEPLOYER
   in the step-1 output.
3. The live LLM run, which **sends transactions** on Tachi Signet:
   ```
   TRYIT_STOP_CMD="pm2 stop <try-it name>" TRYIT_START_CMD="pm2 start <try-it name>"      bash scripts/server-finish.sh --skip-pull --yes
   ```
   **Run it when the LLM free-tier quotas are fresh.** On the morning of 6 Dec the local sweeps used them up (half the
   decisions fell back to the script, so a bigger sweep was stopped). Gemini's free-tier daily quota resets at midnight
   US Pacific (13:30 IST); Groq limits by the minute and by the day. If the server uses the same API keys, run step 3
   after 13:30 IST. The summary prints `llmDecisions` and `fallbackDecisions`: many fallbacks mean the quota ran out,
   and since the fallback never confesses, that run cannot show a model confession.
   It registers three fresh LLM sellers (deployer mints them test OMT; relayers pay the rest), plays rounds until a
   model confesses (up to 2 attempts x 10 rounds), waits for the indexer to see the verdict, snapshots, rebuilds,
   restarts, and prints the model, its rationale, the explorer links and the /verify link. Stopping the try-it server
   during the run keeps the two processes from sending with the same relayer key at once. If nobody confessed, it says
   so; nothing is forced. Run it again to retry.
4. nginx: compare the site's server block with `deploy/nginx-omerta.conf` (the `X-Forwarded-For` and `X-Real-IP`
   lines). The Try It rate limit uses the last X-Forwarded-For entry; without it every visitor shares one bucket.
   `sudo nginx -t && sudo systemctl reload nginx`.
5. Restarts: if pm2 does not already run the three services, `pm2 start deploy/ecosystem.config.cjs && pm2 save`,
   then `pm2 startup` once (it prints the command that enables start on reboot).
6. The gas test: pin Foundry 1.5.1 or raise the margin to 950k (see "Known failure"; no contract change).

## Not done, and why
- No Tachi Signet run of the LLM agents and no Run 2 re-snapshot: both send transactions, which this work must not do.
- No model confession on Tachi Signet yet: on the local chain there are 5 in the sweep and 2 of 2 with `tachi:llm-run`; Signet needs step 3 on the server.
- The gas test still fails under Foundry 1.8.4: the cause is settled (test EVM accounting, not the contracts), but pinning Foundry or raising the margin is the owner's call.
- A larger LLM sweep (10 seeds x B, C1, C2, plus organic mode) was started and stopped after 2 runs: the free-tier LLM quotas were used up, so further runs would have measured the scripted fallback.
- The Try It heading says "Tachi Signet" until the first result arrives, because the panel only learns the network from a result. Production is always Tachi, so this only shows in local testing.
