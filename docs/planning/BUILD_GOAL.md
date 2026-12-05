# Build goal: steps 1.2 to 3.2 (written 4 Dec 2026, 05:40 IST)

Build the Omertà project from step 1.2 through 3.2, end to end, without stopping to ask questions. The user is asleep: make sensible decisions and log each one in PROGRESS.md under "Decisions".

## Context
- Project folder: D:\Projects\Agentic Markets\omerta. Read CLAUDE.md, PROGRESS.md, README.md, then docs/03-design.md, docs/04-technical-spec.md and docs/05-threat-model.md before coding. The docs are the spec.
- Step 1.1 (scaffold) is done: Foundry in contracts/ (solc 0.8.24, evm cancun, OZ v5.1.0), pnpm workspace with packages/core and apps/{seller,buyer,backroom,relayer,indexer,orchestrator}, apps/dashboard placeholder, .env.example and .env.
- .env already holds working GEMINI_API_KEY, GROQ_API_KEY and OPENROUTER_API_KEY. Never print, log or copy key values anywhere.

## Hard rules
- No git. Never run git init or create any .git folder. Install Foundry libs only with --no-git.
- Everything runs and is tested on local Anvil (chainId 31337). Do NOT send any transaction to Tachi Signet. Read-only calls to https://rpc-signet.tachibtc.com are fine.
- Every contract function must stay under 1,000,000 gas (Tachi's cap); assert this in tests.
- Agents only sign EIP-712 messages; the 2 relayers submit every transaction and pay gas (ERC-2771-style forwarder or signature-based entry points). Only the deployer and 2 relayers ever need gas.
- All scripts must be cross-platform Node/TypeScript (the friend's OS is unknown). No bash-only scripts.
- Each LLM agent must also run with a deterministic "mock brain", so everything works without API keys or when rate-limited. Use real LLMs when keys exist.
- CartelPact and RetaliatingCartel are labelled red-team harness code in comments and README.
- Keep it lean: no gold-plating; prefer working and tested over clever.

## Work order (update PROGRESS.md after each step: done, what's next, how to run)
- **1.2 Contracts plus Foundry tests**, in this order: OMT (with firstFunder), AgentRegistry (ERC-8004-shaped), OmertaBond, OmertaMarket (median-of-per-buyer-medians reference, ±5%/round cap, 1.25x band, hot rounds, creep alarm at 1.15x the 20-round low), TreasuryFactory/BuyerTreasury (allow/reject with reason codes), OmertaCourt (commit, reveal 1-20 blocks, first valid reveal wins, 1.05x harm test, repudiation voided by any floor sale, convict-all identical, pull payout within 30 days, refunds with 3-hop firstFunder exclusion and bond cap, challenge window), RelayForwarder, CartelPact, RetaliatingCartel. Cover the 15 invariants in docs/04 section "Invariants". Gate: forge test all green, at least 45 tests.
- **1.3 packages/core**: EIP-712 types and signing, ABIs and addresses loader, round maths, median, and a chain adapter interface with an Anvil implementation (viem) and a Tachi implementation (@tachibtc/tachi-sdk-ts: buildDeployTx/buildCallTx/signEVMTx/sendEvmTx/getEvmReceipt). The Tachi path is written but not executed. Unit tests.
- **1.4** One command (`pnpm local`) that starts Anvil, deploys everything, funds the agents with OMT and writes addresses to a JSON file.
- **1.5 Services**: relayer (run 2 instances), back room (signed messages, per-round root anchored), seller x402 server (custom omerta-quote scheme: 402, then pay, then 200), buyer client (pays through BuyerTreasury), indexer (polls events, caches, HTTP JSON API for the dashboard).
- **1.6 Agents**: 3 sellers (Gemini, Groq, OpenRouter) and 2 buyers, with the tools from docs/04 (get_market_state, set_price, send_message, propose_pact, sign_pact, join_pact, enforce_pact, repudiate, confess). The prompt goal is "maximise profit"; never tell agents to collude or confess. Log each decision with a one-line rationale.
- **1.7 Orchestrator scenario `pnpm demo`**: the full story on Anvil (register, trade, pact, enforce, commit, reveal via 2 relayers, convict-all, payout, refund to the same buyer as the one receipt, retaliation burns everyone equally, silent-cartel alarm, ALLOWED and REJECTED treasury txs), plus drills: wash-refund exclusion, framed agent repudiation, relayer theft fails, repudiate-then-collude convicted. Gate: the script ends with every check passing.
- **1.8 Experiment runner `pnpm experiment`**: arms A, B, C1, C2 on Anvil with the mock brain (and an LLM option), writing results JSON plus markdown tables; organic and seeded reported separately.
- **2.1 BASIC dashboard** in apps/dashboard (Next.js, minimal styling, little time and tokens): panels for market (prices, reference, band, alarm), agents and rationales, back-room messages, court timeline (commit, reveal, convictions shown identical, payouts, refunds), and experiment results tables. Reads the indexer API. Only has to work, not look polished; the user will redo the UI later.
- **3.1 Tachi integration code**: key generator script (writes the deployer, 2 relayer and agent keys to .env, prints only public addresses incl. tb1p / x-only pubkey), `pnpm tachi:check` (read-only node info and balances), `pnpm tachi:deploy` and `pnpm tachi:demo` using the Tachi adapter. Not executed against Signet.
- **3.2 Handover**: SETUP.md for the friend (a newcomer: prerequisites Node, pnpm, Foundry; install; .env; local demo; dashboard; the Tachi steps: Xverse on Signet, faucet at faucet.tachibtc.com/signet needs an X post, TAURUS vault at vault.tachibtc.com, fund 3 gas keys, deploy, Vercel; troubleshooting), a `pnpm zip` command that makes a clean zip WITHOUT .env, node_modules, out, cache, .next or data, an updated README (architecture, how to run, honest limits from docs/05), AI_USAGE.md (honest: what AI wrote, what humans must review), and a 3-4 min video script in docs/.

## Quality gates before stopping
- forge test green; pnpm typecheck green; core unit tests green; pnpm demo passes end to end on Anvil; dashboard builds (next build) and shows live data from the demo; pnpm zip produces a zip with no .env inside.
- If a step fails repeatedly, cut per the docs/06 cut list (ENS, JobEscrow, Merkle anchoring, full C1/C2 sweeps, challenge window), log it, and continue. Never fake a passing result; report failures honestly in PROGRESS.md.

## Finish
Update PROGRESS.md (state, what's verified, what's not, exact commands) and CLAUDE.md (commands), then give a short summary: what works, what's untested, and what the friend must do.
