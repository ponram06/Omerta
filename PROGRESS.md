# Omertà: progress

## Current state (4 Dec, end of the autonomous build: steps 1.2 to 3.2 done on Anvil)

### Verified (run and passing on this machine)
| Gate | Command | Result |
|---|---|---|
| Contracts | `pnpm test:contracts` | 81 tests pass (11 suites), incl. gas caps: worst call reveal 5x4 = 882k, closeRound 16 buyers = 461k, worst deployment 918k in-call |
| Tachi fit (read-only) | `pnpm tachi:simulate` | ALL DEPLOYABLE, worst unit 901k gas (RelayForwarder) against the live Tachi node; no tx sent |
| Typecheck | `pnpm typecheck` | green, all 8 packages incl. dashboard |
| Core unit tests | `pnpm test` | 8/8 |
| Local deploy | `pnpm local` (`-- --exit` to stop after deploy) | deploys, funds, registers |
| Demo | `pnpm demo` | DEMO PASSED 38/38 in ~62 s (story + 8 drills), writes data/demo/report.json |
| Experiment | `pnpm experiment` | 4 arms x 2 modes x 3 seeds x 14 rounds, mock brain; data/experiments/results.md (A no confession; B/C1 confess; C2 holds) |
| Dashboard | `pnpm dashboard:build`, `pnpm dashboard` | multi-page site (D26): landing (hero + 10 sections), /dashboard console, /court, /agents, /experiment, /protocol; WebGL glass stage with CSS-3D fallback; "Declassification" loader. next build OK; every page and landing section screenshot-checked in headless Edge (software WebGL) at 1440 and 1920 wide; no console errors. Data: indexer, else /api/snapshot, else bundled public/demo-snapshot.json |
| Handover zip | `pnpm zip` | dist/omerta-handover.zip, no .env inside (checked) |
| Docs | - | SETUP.md, README.md, AI_USAGE.md, docs/10-video-script.md |

### NOT verified (honest)
- Nothing has been sent to Tachi Signet (hard rule). `tachi:deploy`, `tachi:demo` and the Tachi send path in `packages/core/src/chain.ts` are written against tachi-sdk-ts 0.3.0 but never executed with a transaction. `pnpm keys` was tested only on a temp file, not on the real .env.
- LLM brains (Gemini, Groq, OpenRouter) are wired with mock fallback but were not exercised: the demo and the experiment ran on the mock brain. No .env key value was read or printed.
- The site was checked in headless Edge at 1440 and 1920 wide; tablet/phone layouts collapse to one column but were not screenshot-checked. In software WebGL (no GPU) the landing loader can run to its cap and the stage is slow; real GPUs are fine.
- macOS/Linux not tested (Windows 11 only).
- Vercel deploy not done.

### What the friend / user must do next (Phase 3)
Full step-by-step handover: `next-steps/00-START-HERE.md` (01 publish, 02 Tachi funds, 03 deploy and live run, 04 LLM runs, 05 human review, 06 Vercel, 07 video, 08 README and submission, 09 scope and claims). Summary:
1. Follow SETUP.md Part B: Xverse on Signet, faucet (X post), deposit in the vault, `pnpm keys`, fund DEPLOYER + RELAYER1 + RELAYER2, `pnpm tachi:check`, `pnpm tachi:deploy -- --yes`, `pnpm tachi:demo`. Expect first-run fixes in the Tachi adapter.
2. Add LLM keys to .env and run `pnpm demo -- --llm` and `pnpm experiment -- --llm --seeds 1`; quote only measured numbers.
3. Human review per AI_USAGE.md (court, facets/Extendable, Sig, market, treasury).
4. ETHGlobal requires a public repo with commit history; this folder has no git (user's rule). Decide how to publish before submission.
5. Deploy the dashboard to Vercel, record the video (docs/10-video-script.md).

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
