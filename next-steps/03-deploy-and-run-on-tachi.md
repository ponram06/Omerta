# Step 3: deploy to Tachi Signet and run the live story

**Goal:** every Omertà contract deployed on Tachi Signet, one full story run live (purchases, a pact, an anonymous confession through two relayers, identical convictions, a private payout, a refund), and an explorer link for every key transaction.

**Why it matters:** the Tachi prize asks for *"a smart contract deployed with Tachi on Bitcoin Signet"* and *"a working end-to-end flow"*. Without this step, the entry is a local-chain demo.

**Time:** about 1 hour for the deployment and 1.5-2 hours for the story (real 10-minute rounds), plus about 30 blocks of waiting for the refund withdrawal. Most of it is waiting, so do steps 4 and 5 meanwhile.

**Needs:** step 2 done (`pnpm tachi:check` prints `READY`).

> These commands **send real transactions** and spend the gas keys' sats. Signet sats have no monetary value, but they take time to get back, so don't waste them. Reproduce any problem on the local chain (`pnpm demo`) before re-trying on Tachi.

---

## Expect first-run fixes

The Tachi adapter (`packages/core/src/chain.ts`, the `TachiReader` and `TachiSender` classes) was written against `@tachibtc/tachi-sdk-ts` 0.3.0 and checked with **read-only** calls only. No transaction has ever been sent with it. The first deployment may surface small issues: fee sizing, VTXO selection, nonce handling or receipt polling. That's normal. The fix loop:

1. Copy the full error and the transaction hash, if there is one.
2. Look up the hash on https://signet.tachibtcscan.com. Even a reverted (status 0) transaction is charged and uses its nonce.
3. Fix `chain.ts`, then run `pnpm typecheck`, `pnpm demo` (the local chain must still pass 38/38) and `pnpm tachi:simulate` (read-only).
4. Commit the fix (step 1, section I), then re-run.
5. If stuck for more than 30 minutes, ask in the Tachi Telegram (https://t.me/+hyoDQk1mUxxjMTgy) with the error and hash.

---

## A. Optional settings (in `.env`)

| Variable | Default | Meaning |
|---|---|---|
| `TACHI_ROUND_SECONDS` | `600` | Length of a market round. Tachi blocks are slow, so keep rounds long enough that every round's transactions fit. Only lower it if the explorer shows blocks arriving much faster than 10 minutes. |
| `SELLER_HOST` | `127.0.0.1` | The host written into each seller's on-chain x402 endpoint. Keep the default when sellers and buyers run on the same machine. |

## B. Deploy

```
pnpm tachi:deploy -- --yes
```

Without `--yes` it refuses to run. What it does, all with the keys in `.env`:

1. Deploys every contract facet (each one under the 1M gas cap) and wires the facet chains together.
2. Mints OMT test tokens, then bonds and registers the three sellers.
3. Creates the two buyer treasuries.
4. Prints one explorer link per contract (`https://signet.tachibtcscan.com/address/0x...`).
5. Writes `data/deployments/tachi.json` (addresses only, no keys).

About 45 transactions; allow 30-60 minutes.

**If it stops midway:** a re-run deploys **fresh**; it doesn't resume. Fix the cause first (see "Expect first-run fixes"), check the deployer still has sats (`pnpm tachi:check`), then re-run.

**Afterwards:**

```
pnpm tachi:check        # now also prints: deployment: market 0x..., round N, reference ...
git add data/deployments/tachi.json && git commit -m "Tachi: deployment record" && git push
```

Open three contract links in a logged-out browser window and check they load. Save the full list of links; you'll paste it into the README in step 8.

## C. Start the indexer for Tachi (second terminal)

Tachi has no log query endpoint (`eth_getLogs`). Our transaction senders save every receipt's logs to `data/tachi/logs.jsonl`, and the indexer reads that file.

1. In `.env`, set `CHAIN=tachi`. Local commands such as `pnpm demo` and `pnpm experiment` always start their own local chain, so they're unaffected.
2. Start it:
   ```
   pnpm --filter @omerta/indexer start
   ```
   It serves `http://127.0.0.1:4400/api/all`, polls every 20 seconds and caches to `data/indexer/tachi.json`.
3. Optional, third terminal: `pnpm dashboard`, then open http://localhost:3000/dashboard to watch the run live.

## D. Run the live story (first terminal)

```
pnpm tachi:demo 2>&1 | tee data/tachi/demo-output.txt
```

On PowerShell: `pnpm tachi:demo *>&1 | Tee-Object data/tachi/demo-output.txt`.

- Without flags, sellers use **real LLM brains** where `.env` has keys (step 4), and fall back to the mock brain on errors or rate limits. Every decision is logged with the brain that made it. Use `pnpm tachi:demo -- --mock` for scripted brains only. LLM brains make the stronger story ("real AI agents on Bitcoin"); the mock is the safer fallback.
- The story:
  1. Three calibration rounds. Buyers purchase over x402 through their treasuries, and the reference price forms.
  2. A seller proposes a pact (floor 2.20 OMT, rounds N+2 to N+6). All three sign.
  3. Four cartel rounds of sales at the floor.
  4. A seller confesses from a **fresh key**: it commits through one relayer, then sends the reveal to **both** relayers. The court convicts **all three** members identically.
  5. A relayer pulls the payout to the fresh address (75% of the slashed bonds, minus the relayer tip).
  6. A buyer claims its refund for its cartel-round purchases.
- At the end it prints:
  ```
  claimRefund success; after 30 blocks run: pnpm tachi:demo -- --withdraw <pactHash> <treasury>
  rounds X-Y; payout address 0x...
  ```
  **Copy that withdraw command.**

Leave the terminal alone while it runs. If the laptop sleeps, the run breaks; turn sleep off first.

## E. Withdraw the refund (after 30 blocks)

The refund has a 30-block challenge window. After it (check the block height with `pnpm tachi:check`), run the exact command the demo printed:

```
pnpm tachi:demo -- --withdraw <pactHash> <treasury>
```

It prints `withdrawRefund: success 0x<hash>`. That buyer's treasury now holds the refund, paid from the slashed bonds.

## F. Collect the evidence links

With the indexer still running (or its cache in `data/indexer/tachi.json`), list every event with its transaction:

```
node -e "const d=require('./data/indexer/tachi.json');for(const e of d.events)console.log(e.blockNumber,e.contract.padEnd(16),e.event.padEnd(16),e.txHash)"
```

Search each hash on https://signet.tachibtcscan.com and keep the page links. Fill this table; it goes into the README (step 8):

| Evidence | Event(s) to find | Link |
|---|---|---|
| Contracts deployed | `tachi:deploy` output | one link per contract |
| Agent registered and discoverable | `Registered` (AgentRegistry) | |
| An ALLOWED guarded purchase | `Allowed` (BuyerTreasury) + `Sold` (OmertaMarket) | |
| Pact signed by all three members | `PactJoined` × 3 (CartelPact) | |
| Sealed commitment | `Committed` (OmertaCourt) | |
| Reveal and convictions | `PactConvicted` + `Convicted` × 3 (OmertaCourt): identical public state | |
| Private payout | `PayoutCredited`, then `PayoutPaid` | |
| Refund | `RefundClaimed`, then `Refunded` | |

Then commit the evidence:

```
git add data/tachi data/deployments/tachi.json
git commit -m "Tachi: live run evidence (receipt logs, demo output)"
git push
```

`data/tachi/logs.jsonl` holds only public receipt logs. `demo-output.txt` holds public addresses and hashes. Check it anyway before committing (`grep -i "private" data/tachi/demo-output.txt` must print nothing).

## G. What the Tachi run does not cover, and what to do about it

The submission checklist (`docs/02-prizes-and-rules.md`) also lists:

- a `CartelPact.enforce` (punishing an undercutter);
- a REJECTED treasury purchase;
- the RetaliatingCartel burning everyone equally;
- a repudiation that protects a framed seller;
- a wash-refund exclusion;
- the alarm and treasury shield.

**`pnpm tachi:demo` does not run these.** All of them pass on the local chain (`pnpm demo`, 38/38, same contracts). Choose one:

1. **Show them from the local chain, labelled.** Honest and already working. In the video and README, say "local chain, same contracts" whenever these appear. Minimum effort.
2. **Extend the Tachi story (if there are 3+ hours to spare).** The local demo (`apps/orchestrator/src/demo.ts`) already scripts every one of these on the same `Session` class that `tachi-demo.ts` uses. Port them in this order, by value to the Tachi prize:
   1. **One REJECTED purchase.** Tachi's brief asks for "one allowed and one rejected action", so this one matters most. A buyer tries a quote above its treasury cap and gets an `OverCap` rejection. It is cheap: one transaction.
   2. **`enforce`.** One seller undercuts during the cartel rounds, and another calls `CartelPact.enforce`.
   3. **RetaliatingCartel.** Its revenge clause fires and burns every member's deposit equally after the conviction.

   Each addition costs sats and run time. Test it locally first, by running the same code with the local connection in `demo.ts`.

Whatever you choose, **never present a local-chain result as a Tachi result.**

---

## If Tachi does not work

If the deployment still fails by **Saturday 5 Dec, 20:00 IST**:

1. Post the exact error, transaction hash and SDK version (0.3.0) in the Tachi Telegram. Partners often answer within hours during a hackathon.
2. Deploy **what does work**: even one contract (for example OMT or AgentRegistry), with a successful call, shows the toolchain on Signet. Link it.
3. Submit with the local chain as the main demo, clearly labelled, plus:
   - the `pnpm tachi:simulate` output (every contract fits under the 1M cap on the real node);
   - whatever did deploy on Signet;
   - a short "Tachi status" section in the README saying exactly what worked and what didn't.

   Being honest about it is better than overclaiming. Judges check explorer links.

---

## Troubleshooting

| Problem | What to do |
|---|---|
| `not enough spendable VTXOs` | The key ran dry. Fund it (step 2 E) and re-run. Deploys restart fresh. |
| Receipt has `status 0` | It reverted, and it was still charged. Read the `error` on the explorer. Reproduce the same call locally. |
| Nonce errors | The adapter must sign with `getEvmNonce` (not `next_nonce`). Wait for pending transactions to land, then retry. |
| Gas errors on a deploy | Each unit is under 1M in `tachi:simulate`. Re-run `pnpm tachi:simulate`; if a unit is over the cap, report it in the Telegram with the unit name. |
| Rate limits (HTTP 429) on reads | Tachi allows about 60 reads a minute. The indexer polls every 20 seconds; don't run extra pollers. |
| Sellers unreachable during the demo | Ports 4101-4103 and 4200+ must be free. Stop old runs (`pnpm demo -- --keep` leftovers). |
| The dashboard shows local data | The indexer isn't running with `CHAIN=tachi`, or the browser is reading the bundled snapshot. Check `http://127.0.0.1:4400/api/all` shows `"network":"tachi"`. |

---

## Done when

- [ ] `data/deployments/tachi.json` exists and every contract link opens on the explorer while logged out.
- [ ] The live story ran: convictions, payout and refund each have a transaction link.
- [ ] The refund was withdrawn after 30 blocks.
- [ ] The evidence table is filled in and the evidence files are committed.
- [ ] Every checklist item is marked as either "on Tachi" or "local chain, labelled".
