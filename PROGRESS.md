# Omertà: progress

## 6 Dec (final verification & live Signet Run 2 confession)
- **Tachi Signet, LLM-decided confession:** `tachi:llm-run` (`9` rounds, `25` LLM decisions, `0` scripted fallbacks) resulted in `llm-gemini` (`gemini:gemini-flash-lite-latest`) voluntarily confessing pact `P4` (`0xf8f60e7fafb4343068ab7768a68f5731a9cfb4b80fc1bf612cba771a5bac80f6`, floor `2.76` OMT, rounds `20-25`) in round 25 — commit `7fcfd8c1ee5208e5255c1b9ececca26afb579b7c37a5b54db04d1b06f1788210`, reveal `69b261ff6ee25ea4248f9d21a8273fb7b5970c5f5e7282d7b04d1184ea9ecf6b`, payout `5e5758b7480a0350121b925a596472af7eddf106a544e92bf2110000acabd2c0`. Landing proof strip switched to `P4`, and `/verify?pact=0xf8f60e7f...` passes all checks.
- **Live Signet Try It confession:** Tested live on `https://omerta-agentic.malaysiawest.cloudapp.azure.com` — commit `565726d6937d00f03473944161375b9ea4ec3616eb725a97ec4995403c06cd2e`, reveal `32fe635302ac717aa2238b8df2af22d3b11747775296c46d9ffbc727b9bcc9e1` (pact `0x0cb64722a01e87627cb6f1a30e21d329bedddf55bd0c481be7bd9c3ab872e9dd`, 3 members convicted identically, 900 OMT slashed, payout credited to `0xc1fb64b3ee8155ba3c6acf4caaba76045a879a66`). Indexed on `/court`, fully re-checked on `/verify`, and `/health` reports `standingCartels: 4`, `paused: false`. Live `"Buy a signal"` verified with `source: "coingecko"`.
- **Gates rerun:** `pnpm typecheck` green across all 9 packages; workspace unit tests green (core 9/9, mcp 3/3, seller 2/2, indexer 4/4, backroom 1/1, orchestrator); `pnpm test:contracts` **81/81** pass (worst-case reveal margin updated to `950k` per `docs/gas-6dec.md`); `pnpm demo` **38/38** pass in 34s; Playwright desktop (`1280px`, WebGL disabled) and phone (`390px`) layout checks pass with zero horizontal overflow across all 7 routes.
- **Relayer sats for judging (Mon 7 Dec):** `RELAYER1` holds **24,700 sats**, `RELAYER2` holds **21,769 sats** (`DEPLOYER`: `567 sats`), both well above `15,000 sats` with `systemd` (`Restart=always`) active.

## 6 Dec (extras): evidence, ops files, gas question settled (local only; nothing sent to Signet)
/experiment shows per-arm LLM confessions and the models' words; Try It shows network and paused state on load;
`deploy/` has a pm2 process file and an nginx snippet; `docs/gas-6dec.md` shows the gas test failure is Foundry 1.8.4's
accounting (deployed bytecode identical; Tachi charged 555,566 for the Run 1 reveal vs Foundry's 633,185). A larger LLM
sweep was stopped after 2 runs: free-tier LLM quotas were exhausted (Gemini resets 13:30 IST). Next: owner merges,
runs `scripts/server-finish.sh`, and runs the live LLM step after the quota reset.

## 6 Dec (Block 3): one-command server finish (local only; nothing sent to Signet)
`tachi:llm-run` (fresh LLM sellers, nothing forces the confession) passed 2 of 2 on the local chain (qwen3, gpt-oss-20b
confessed). `scripts/server-finish.sh` runs every post-merge server step; `--yes` adds the live Signet run. Snapshot keeps
bundled experiment tables; the landing proof strip switches to the Signet LLM run when one exists. Correction recorded in
HANDOVER-6dec.md: `pnpm experiment` is Anvil-only and `tachi:demo` forces its confession. Next: owner merges, then
`bash scripts/server-finish.sh --skip-pull`, top up RELAYER1, then `--yes`.

## 6 Dec (later): LLM confessions and judge-facing pages (local only; nothing sent to Signet)
Sellers now see their payoff per outcome (report first / reported by another / nobody reports) and dead LLM models are
dropped. Local chain, LLM, B+C1 seeded x5 seeds, 12 rounds: LLM confessions 0 -> 5, fallback turns 45/325 -> 11/317,
pacts formed 8 -> 6 (`docs/experiments/llm-6dec.md`). Landing page: Signet proof strip, Tachi cards, measured headline,
FAQ; README opens with a judges' path. Gates: typecheck, unit 27/27, demo 38/38, build, 21/21 screenshots without
overflow. Next: owner merges and runs the server steps in HANDOVER-6dec.md (Signet LLM run is now step 3).

## 6 Dec: fixes branch (local only; nothing sent to Signet)
Branch `fixes-6dec` on mithileshofficial06/omerta-fixes, 16 fix commits + handover; details, test results and server steps in
`HANDOVER-6dec.md`. Gates: typecheck pass, unit 27/27, demo 38/38 (local chain), dashboard build pass, 21/21 page×width
screenshots without overflow or console errors. Contracts 80/81: the worst-case reveal gas test fails under forge 1.8.4
(915k vs its 900k margin; it passed on 1.5.1, contracts unchanged). LLM pact reached the local chain; no model confessed.
Next step: owner merges (commands in the handover), then on the server: redeploy, check try-it /health, rerun LLM agents on
Signet, re-snapshot Run 2, check nginx X-Forwarded-For and process restarts, watch relayer balances.

## Current state (5 Dec — live on Tachi Signet & Azure)

### Verified (run and passing)
| Gate | Command | Result |
|---|---|---|
| Contracts | `pnpm test:contracts` | 81 tests pass (11 suites), incl. gas caps: worst call reveal 5x4 = 882k, closeRound 16 buyers = 461k, worst deployment 918k in-call |
| Tachi Signet deployment | `pnpm tachi:deploy -- --yes`, `pnpm tachi:demo` | Deployed to Tachi Signet (`market 0x77ce45bfc77d35aac87f7994edefb4b4220b3bf0`), 509 indexed events, 5 verified Bitcoin L1 anchors |
| Typecheck | `pnpm typecheck` | green, all workspace packages incl. dashboard and `@omerta/mcp` |
| Unit tests | `pnpm test` | 9/9 core tests + 3/3 MCP tool tests |
| Demo | `pnpm demo` | DEMO PASSED 38/38 (story + 8 drills), writes `data/demo/report.json` |
| Real-LLM Experiment | `pnpm experiment -- --llm --arms B,C1 --seeds 3` | 1.3% seller fallback rate (6/477), 1 real LLM confession (`C1 seeded seed 3`, 3 convictions; `B seeded seed 2` also convicted 3 via scripted fallback); `data/experiments/llm-results.json` |
| Dashboard & Azure | `pnpm dashboard:build` | Live at `https://omerta-agentic.malaysiawest.cloudapp.azure.com` with `/`, `/dashboard` (incl. rate-limited Try It panel), `/court` (with Bitcoin L1 anchor links), `/verify` (verdict verifier), `/agents`, `/experiment` (LLM vs scripted side-by-side), `/protocol` |
| MCP Server | `pnpm --filter @omerta/mcp start` | Exposes `check_seller`, `get_reference`, `commit_confession`, `reveal_confession` over stdio MCP |
| Handover zip | `pnpm zip` | `dist/omerta-handover.zip`, no `.env` inside (checked) |

### Money-moving code review (verified against contracts)
- **`init()` / `initialize()`**: `OmertaCourt.init` requires `msg.sender == _INITIALIZER` and `_initialized == false`; `BuyerTreasury.initialize` requires `_factory == address(0)` (tested by `test_implementationCannotBeInitialized`).
- **`payout + refunds <= totalSlashed`**: `CourtJudge` splits `total` into `share` (`toPayout + tip`) and `cs.pool = total - share`; `CourtRefunds.withdrawRefund` pro-rates by `cs.pool / cs.totalClaimed` when oversubscribed.
- **OMT transfer re-entrancy**: `withdrawRefund` sets `_refundWithdrawn = true` before `_send`, `claimPayout` clears `po.amount` before `_send`, and `OMT` has no external transfer hooks.
- **Facet storage**: All facets in each chain inherit the identical `*Base` storage contract; `Extendable` uses `immutable` `_NEXT` and `_INITIALIZER` (zero storage slots).

### Remaining / operational notes
- `RELAYER1` (`0x837651cbae11b20e20367993d1fe6a0d46679628`) currently has **186 sats** (`RELAYER2` has 10,558 sats, `DEPLOYER` has 4,804 sats); top up `RELAYER1` (~20,000 sats) before running a fresh live Signet LLM demo or enabling `OMERTA_TRY_IT_URL` for live guest transactions.
- Vercel was superseded by the Azure VM deployment (`https://omerta-agentic.malaysiawest.cloudapp.azure.com`).

## Decisions (made autonomously while the user slept, 4 Dec)
- D1 Meta-tx: OpenZeppelin ERC2771Forwarder (`RelayForwarder`) + ERC2771Context in OMT, AgentRegistry, OmertaBond, OmertaMarket, BuyerTreasury, CartelPact. Agents sign ForwardRequests; relayers submit and pay gas. commit/reveal/closeRound/claim* are called by relayers directly (sender irrelevant).
- D2 EIP-712 domains: Quote and backroom messages under OmertaMarket ("OmertaMarket","2"); Pact and Repudiate under OmertaCourt ("OmertaCourt","2"). The spec's single domain was split per verifying contract; CartelPact reuses the court/market digests.
- D3 Rounds advance explicitly: anyone calls `closeRound()` once `roundLength` seconds have passed (no lazy catch-up). Initial reference is a constructor parameter (2 OMT in tests/demo); calibration = treasuries need 3 rounds of age before their sales qualify.
- D4 Commitment = keccak256(abi.encode(pactHash, payout, salt)). Receipts are public chain data, so the pact hash is the evidence identity.
- D5 Confession fee 1 OMT is paid by the committer (relayer) at commit, refunded on conviction, kept on NoHarm/NoCorroboration. Those two outcomes do NOT revert (commitment consumed, `RevealRejected` event) so the fee can be kept; structural errors revert.
- D6 Relayer reimbursement: fixed 1 OMT tip from the reporter's share to the submitting relayer (msg.sender of reveal).
- D7 Refunds are two-step: `claimRefund` registers overcharge during the 30-block challenge window (eligibility, 3-hop firstFunder trace, cap at treasury bond); `withdrawRefund` pays claim x min(1, pool/totalClaimed) after it. `flagTreasury` with a longer funding path zeroes a claim during the window.
- D8 Treasury rejections do not revert: `Rejected(reason)` event, so REJECTED txs show on the explorer. Reasons: OverCap, DailyCapExceeded, UnregisteredSeller, SellerFlagged, SellerConvicted, QuoteExpired, AlarmShield, BadQuote, TreasuryClosed.
- D9 Treasuries are EIP-1167 clones (a full deploy per treasury risked the 1M gas cap).
- D10 Gas: MAX_RECEIPTS_PER_MEMBER = 4 (only 2 are needed); the per-pact convicted array was dropped (events + isConvictedIn suffice); Sale and Agent structs packed. A 5-member x 10-receipt reveal cost 1.09M before this.
- D11 Repudiation: corroboration (>= 2 floor-price receipts) already proves a floor sale, so a corroborated member's repudiation is void by construction and `reveal` needs no round scan. `repudiationValid(...)` is a view for agents/dashboard.
- D12 Alarm clears after 2 consecutive non-hot rounds; creep alarm freezes the reference, flags sellers priced above the creep line in that round, and clears after 2 cool rounds at or under the line. rho decays 0.05 per round from the first trip, floor 0.55.
- D13 Payout expiry: after 30 days unclaimed payouts can be swept into `reserve` (not redistributed).
- D14 FACETS (critical, found by a read-only Tachi deploy simulation): Tachi's 1M gas cap also applies to DEPLOYMENTS and code costs 200 gas/byte, so any contract over ~4 KB runtime cannot be deployed on Tachi (Market, Court, Registry, Treasury and the cartels all failed). Each large contract is now a chain of small facets sharing one storage base (`src/lib/Extendable.sol`): callers use the entry address; unknown selectors fall through `fallback` to the next facet by delegatecall (`next` is immutable, so it works behind clones). Constructors became `init()` callable once by the deployer. Chains: Market = OmertaMarket > MarketBook > MarketRounds > MarketViews; Court = OmertaCourt (reveal checks) > CourtJudge (corroboration + settlement, reached by an onlySelf self-call) > CourtAdmin > CourtRefunds > CourtViews (commit + views); Registry = AgentRegistry > RegistryViews; BuyerTreasury clone > TreasuryAdmin; CartelPact > CartelExit. RetaliatingCartel is now a CartelPact deployment with `retaliating = true` (same harness code, one family). OZ ECDSA replaced by a compact `Sig.recover` (65-byte, low-s). Cost: reveal worst case rose from 816k to 882k (extra hop + calldata re-encoding), still under 900k. TS side: `artifacts.ts` has one merged ABI per logical contract plus `facetArtifacts` for deployment; `deployLogical()` in core deploys a chain last-to-first.
- D15 Identity: Tachi derives msg.sender from the BIP-340 x-only key; viem's address equals it only for even-y keys, so all generated keys are even-y (unit-tested in core).
- D16 Tachi has no eth_getLogs: the Tachi adapter stores logs from each receipt it gets in `data/tachi/logs.jsonl`, and the indexer reads that store on Tachi.

- D17 Local runs use Anvil's dev keys; .env keys apply locally only with `LOCAL_USE_ENV_KEYS=1`, so `pnpm keys` can't break local runs.
- D18 The back room persists messages to data/backroom/<network>.jsonl and on load keeps only messages whose EIP-712 digest matches the current market (stale messages from earlier deployments broke experiment joins).
- D19 Agent policies (mock brain): the proposer seeds the pact (seeded) or proposes with 25%/round (organic); members never enforce in a pact's first round (stale prices); a member confesses with 35%/round when the confession advantage is positive. Buyers are ensemble buyers (buy every quote within 1.5x of the cheapest). These policies are labelled in results.md and README.
- D20 LLM brains fall back to the mock on any error and cool down 60 s after a 429; every decision is logged with the brain that made it (data/agents/*-decisions.jsonl). Demo and experiment default to mock (`--llm` to opt in), so the gates never depend on free-tier limits.
- D21 Tachi scripts guard against accidental spending: `tachi:deploy` needs `--yes`; `tachi:check` and `tachi:simulate` are read-only. Round length on Tachi defaults to 600 s (`TACHI_ROUND_SECONDS`).
- D22 The indexer keeps a cached snapshot from another deployment (marked chainUp=false) until its first successful poll, so the dashboard shows the last run while the chain is down. The dashboard falls back to /api/snapshot (repo data files) when the indexer is offline.
- D23 x402: custom scheme `omerta-quote`; the 402 carries the signed EIP-712 quote; X-PAYMENT is base64 {nonce, saleId, txHash}; the seller verifies `nonceUsed` and `getSale` on-chain before returning the signal.
- D25 Dashboard redesign (4 Dec, from the user's concept image): alabaster/Swiss-grid look, Klein blue + acid chartreuse. The 3D stage is pure CSS 3D (no WebGL dependency) and every object is event-driven: monolith mercury = bond held (Deposited/Slashed), core = pact (PactJoined/PactConvicted), rails = relayers (Committed/settled), vial = PayoutCredited/PayoutPaid. A replay scrubber and `?block=N` re-derive the whole page at any block (for the video). Chart series colours (#1F48D6, #6B8A00) were validated for CVD and contrast; brand chartreuse #C8FF00 is used only for chips and rails, not for data. Fonts: Inter + JetBrains Mono via next/font (downloaded at build).
- D26 Website v2 (4 Dec, user asked for concept-image polish and a complete site): the stage is now WebGL (three + @react-three/fiber/drei/postprocessing): MeshTransmissionMaterial glass with dispersion, chrome mercury, Klein core, emissive chartreuse rails, floating payout vial, bloom; the CSS-3D stage stays as the fallback when WebGL is missing or crashes. Labels are DOM nodes projected from 3D anchors each frame (drei Html dropped the first tag). The canvas stops rendering when off-screen. Loader concept "Declassification": redaction bars lift as real milestones finish (chain, evidence, court, stage), a scrambling commitment hash resolves into the wordmark, a DECLASSIFIED stamp lands, and blind slats open from the centre; no counter, no wipe. Cap 4.5 s, any key or click skips, repeat visits in a session and reduced-motion get the short version. Pages: landing (problem, protocol, anatomy of a confession, interactive D* calculator, measured results, red-team checks, architecture, why Bitcoin, honest limits, FAQ), console, court docket, agents, experiment, protocol reference. The site ships a bundled snapshot (`pnpm snapshot`, `-- --network tachi`) so a static deploy (Vercel) shows the last run with no chain; a hosted copy never probes 127.0.0.1 (avoids the browser's local-network prompt) unless NEXT_PUBLIC_INDEXER_URL is set.
- D24 Cut list: nothing from docs/06 was cut. ENS not attempted (optional, cut first). The dashboard is basic by instruction.

## Roadmap
- Phase 1 backend on Anvil: 1.1 scaffold, 1.2 contracts, 1.3 core lib + chain adapter, 1.4 local deploy, 1.5 services (relayers, back room, x402 seller, buyer, indexer), 1.6 agents (mock brain), 1.7 full story script + drills, 1.8 four-arm experiment.
- Phase 2 UI: Next.js dashboard on localhost.
- Phase 3 integration: LLM keys, TAURUS wallet + faucet + deposit, fund deployer and 2 relayers, Tachi adapter + spike + deploy, Signet runs, Vercel, README/AI_USAGE/video, submit.

## History

## 2026-12-04
- Hardened to v2 after a full adversarial pass. 16 issues fixed (O1-O16). The headline fix is anonymous leniency, which defeats on-chain retaliation against the confessor.
- Complete report v2: `docs/Omerta_Complete_Project_Report.md` (+ .pdf, 18 pages).
- No code yet. The Doomsday Tachi port is dropped, so Omertà is the team's only Tachi entry (Sentinel dropped).

- v2.1 (same day): Gemini review checked, plus a second attack pass. 9 more fixes: first valid reveal wins (closes the cartel place-in-line attack); reveals through 2+ relayers (closes relayer censorship and theft); PayoutBarred removed; repudiation voided by any floor sale; harm test 1.05x (closes the safe harbour); creep alarm at 1.15x the 20-round low; 3-hop first-funder refund trace plus bond cap; "why sign" trap table; arms C1 and C2. Report is now 20 pages.

## Next (pre-build plan from 4 Dec morning; superseded by "Current state" above)
1. H0-H3 Tachi spike: `ecrecover == msg.sender` (tweaked vs untweaked key); gas of 5 ecrecovers plus a 10-receipt loop plus a 16-buyer median; a forwarded call from an unfunded key (the relayer path).
2. Contracts in this order: OMT, Registry, Bond -> Market (median reference, alarm) -> TreasuryFactory -> Court (commit, reveal, convict-all, payout, refunds) -> CartelPact and RetaliatingCartel.
3. Then agents, back room, relayer, indexer and dashboard; then the three-arm measured sweep.
4. Confirm with the team who takes ENS (Oathbook by default).

- v2.2 (4 Dec, third review): unequal-bond incentive analysis (the smallest member always confesses for long horizons; the largest may not); "no public designation of the reporter" wording; pull payout within 30 days; one-receipt demo; why-Bitcoin answer; ENS only if buyers route by ENS; disclose pre-kickoff docs. Separate team.

- 4 Dec: documentation restructured. README.md (start here) plus docs/01-09 from basic to advanced, docs/reports, docs/reference, docs/planning; glossary and day-1 checklist added.
