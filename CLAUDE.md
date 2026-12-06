# Omertà

Anonymous leniency program for AI agent cartels, enforced on Bitcoin Signet through Tachi. Anyone holding a cartel's signed pact can turn it in through commit-reveal from a fresh key. Every corroborated member, the confessor included, is convicted identically in public; the whistleblower is paid privately; overcharged buyers are refunded. Entry for ETHGlobal Agentic Markets (hacking 3 Dec 22:30 IST to 6 Dec 22:30 IST). Its own team; Doomsday, Oathbook and Rialto Syndicate are separate teams.

- Prize: Tachi "Best Agentic App on Bitcoin". ENS optional, cut first, only if buyers discover sellers by ENS.
- Chain: Tachi Signet, chainId 0x54434849 = 1413695561. 1M gas per tx cap; no native BTC in contracts (OMT test token).
- Stack: Foundry plus Remix on Tachi; `@tachibtc/tachi-sdk-ts` plus viem; TypeScript pnpm workspaces (seller, buyer, back room, relayer, indexer); Next.js dashboard on Vercel.
- Docs: start at `README.md`; `docs/01-09` run from basic to advanced; full report (v2.2) in `docs/reports/`.

## Key decisions
- Anonymous leniency (v2.1): convict everyone; the first valid reveal wins (commitments 1-20 blocks old); reveals go through 2+ relayers; payout to the commitment's address (no priority window, no barred list).
- Harm test: pact floor at least 1.05x the reference. Repudiation is voided by any floor sale.
- Reference: median of per-buyer medians from bonded treasuries older than 3 rounds; ±5% per round cap; creep alarm at 1.15x the 20-round low. Band 1.25x.
- Payout share ρ = 0.75 before the alarm, decaying to a floor of 0.55. Seller bond = max(100, 5 x last-10-round revenue).
- CartelPact and RetaliatingCartel are labelled red-team harness code.
- v2.2: per-member incentive math with unequal bonds; "no public designation of the reporter" wording; pull payout within 30 days; one-receipt demo; why-Bitcoin answer.

## Commands
- Git: this clone (D:\Projects-In-Progress\omerta-fixes) has one remote, origin = mithileshofficial06/omerta-fixes; fixes go on branch `fixes-6dec` (see HANDOVER-6dec.md). Never push to ponram06/Omerta, never force-push; d:\omerta\omerta is read-only. Install Foundry libs with `forge install --no-git`.
- `pnpm install` (root). esbuild build script is approved in `pnpm-workspace.yaml` (`allowBuilds`).
- `pnpm build:contracts` / `pnpm test:contracts` (81 tests; Foundry, solc 0.8.24, evm `cancun`; under forge 1.8.4 the worst-case reveal gas test measures 915k > its 900k margin: Foundry accounting, not the contracts, see docs/gas-6dec.md); `pnpm test:gas`; `pnpm abis` after any contract change (regenerates `packages/core/src/artifacts.ts`).
- `pnpm typecheck` (low RAM: `pnpm -r --workspace-concurrency=1 typecheck`); `pnpm test` (27 unit tests); `pnpm reaggregate` (re-derive experiment summaries); each app: `pnpm --filter @omerta/<app> start`.
- Local: `pnpm local` (Anvil + deploy), `pnpm demo` (38 checks; `--keep`, `--llm`), `pnpm experiment` (`--seeds`, `--rounds`, `--arms`, `--llm`).
- Dashboard: `pnpm dashboard` (localhost:3000; reads indexer 127.0.0.1:4400, else data/ files, else bundled public/demo-snapshot.json), `pnpm dashboard:build`. Pages: / (landing), /dashboard, /court, /agents, /experiment, /protocol; WebGL stage + CSS-3D fallback (PROGRESS D26).
- Tachi: `pnpm tachi:simulate` and `pnpm tachi:check` are read-only; `pnpm keys` writes keys to .env (prints public data only); `pnpm tachi:deploy -- --yes` and `pnpm tachi:demo` SEND transactions (never run them without the user's go-ahead).
- Try It on Anvil: `pnpm --filter @omerta/orchestrator try-it:local-world`, then `TRY_IT_NETWORK=local pnpm --filter @omerta/orchestrator try-it` (env: TRY_IT_RESEED=0, TRY_IT_MIN_RELAYER_SATS); `try-it:seed` signs standing cartels off-chain.
- Live LLM run where nothing forces the confession: `pnpm --filter @omerta/orchestrator tachi:llm-run -- --yes` (SENDS txs on Tachi; `--network local` to test after `pnpm local`). `pnpm experiment` runs only on Anvil; `tachi:demo` forces its confession. Server after a merge: `bash scripts/server-finish.sh` (no txs) / `--yes` (adds the live LLM run); pm2 and nginx templates in `deploy/`. Free-tier LLM quotas run out after ~2 sweeps a day (Gemini resets 13:30 IST).
- `pnpm snapshot` (`-- --network tachi`): bundle the latest run into apps/dashboard/public/demo-snapshot.json for static deploys.
- Handover: `next-steps/00-START-HERE.md` (steps 01-09 to submission).
- `pnpm zip`: dist/omerta-handover.zip without .env/node_modules/out/cache/.next/data.
- Local chain: `anvil` (chainId 31337). Tachi has no `eth_*` RPC: deploy and call through `@tachibtc/tachi-sdk-ts` via the chain adapter in `packages/core`; logs come from the receipt store `data/tachi/logs.jsonl`.
- Contracts are facet chains (1M gas cap applies to deployments, so each unit < ~4 KB): see PROGRESS.md D14. Handover docs: SETUP.md, AI_USAGE.md, docs/10-video-script.md.

## Build order (agreed 4 Dec)
Phase 1 backend on Anvil -> Phase 2 dashboard UI -> Phase 3 integration and setup (LLM keys, TAURUS wallet + faucet, fund 3 gas keys, Tachi deploy, Vercel, submission).
Agents only sign (EIP-712); relayers submit every tx and pay gas, so only deployer + 2 relayers need Tachi sats.

## Tachi facts (verified 4 Dec)
RPC `https://rpc-signet.tachibtc.com` (`/tachi_*` routes); explorer `https://signet.tachibtcscan.com`; faucet `https://faucet.tachibtc.com/signet`; Remix `https://remix.tachibtc.com`; MCP `https://mcp-signet.tachibtc.com/mcp` (bearer token); Telegram `https://t.me/+hyoDQk1mUxxjMTgy`. Gas is paid from spendable VTXOs; faucet BTC lands in a vault first and must be deposited.
