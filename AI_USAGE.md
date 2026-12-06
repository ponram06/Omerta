# AI usage

ETHGlobal asks teams to disclose AI-generated and AI-assisted work. This file is that disclosure.

## Summary

Almost all of the code in this repository was written by an AI coding agent (Claude, through Claude Code), working from design documents that a human wrote and reviewed with AI help. The human set the goal, made the product decisions, set the hard rules, and reviewed the design. Large parts of the code have **not yet been reviewed line by line by a human**; the list below says exactly what must be.

## What was written how

| Part | Who | Notes |
|---|---|---|
| Idea, product decisions, prize choice | Human | The leniency idea, the Tachi target and the scope. |
| Design docs (`docs/01-09`, `docs/reports/`) | Human with AI help | Drafted with AI, then hardened through three adversarial review rounds (`docs/09-changelog.md`). |
| Build brief (`docs/planning/BUILD_GOAL.md`) | Human with AI help | The step list and hard rules the agent built against. |
| Solidity contracts (`contracts/src`) | AI | Written by the agent from `docs/04-technical-spec.md`. The facet split (D14 in PROGRESS.md) was the agent's decision after a read-only deploy simulation against Tachi. |
| Foundry tests (`contracts/test`) | AI | 81 tests, including gas-cap assertions and red-team drills. |
| TypeScript packages and apps (`packages/`, `apps/`) | AI | Core library, chain adapters, relayers, back room, x402 seller, buyer, indexer, agents, demo, experiment, Tachi scripts. |
| Website (`apps/dashboard`) | AI | Landing page, console with a WebGL replay of the chain events, court, agents, experiment and protocol pages. Built from the team's concept image (decision D26). |
| Scripts (`scripts/`) | AI | ABI export and the handover zip. |
| README, SETUP, this file, video script | AI | Written for the team; check the claims against your own runs before submitting. |
| Design decisions made during the build | AI | Logged as D1-D26 in `PROGRESS.md`. Each is a judgement call a human should confirm. |

Third-party code: OpenZeppelin Contracts v5.1.0 and forge-std (in `contracts/lib`), viem, `@tachibtc/tachi-sdk-ts`, Next.js, React, tsx and TypeScript. No starter kit was used.

## How the AI's work was checked

- Contracts: 81 Foundry tests, including every function's worst-case gas and every deployment's gas under Tachi's 1M cap.
- Read-only simulation of every deployment against the live Tachi Signet node (`pnpm tachi:simulate`); no transaction was sent to Tachi.
- An end-to-end demo with 38 checks on a local chain (`pnpm demo`), including eight attack drills.
- TypeScript typecheck across all packages and core unit tests.

Tests written by the same AI that wrote the code can share its blind spots. They show the code does what the agent understood the spec to say, not that the spec was understood correctly.

## What humans must review before anyone relies on this

In order of importance:

1. **`contracts/src/OmertaCourt.sol`** (all five facets): the reveal checks, corroboration, the harm test, settlement, payout and refunds. This is where money moves. Check the conviction rule (2+ floor sales, floor at least 1.05x the reference), that the payout goes only to the committed address, the 30-block challenge window and the 30-day expiry.
2. **`contracts/src/lib/Extendable.sol`** and the facet layout: every facet of a chain must share exactly the same storage layout (one base contract per chain); `init()` must be callable once, by the deployer only; `onlySelf` internal steps must not be reachable from outside.
3. **`contracts/src/lib/Sig.sol`**: the compact ECDSA recovery (replaces OpenZeppelin's ECDSA to save code size). Check the low-s rule and the 65-byte length check.
4. **`contracts/src/OmertaMarket.sol`**: the reference price, the ±5% cap, the alarms and the ρ decay.
5. **`contracts/src/TreasuryFactory.sol`**: the spending caps and the rejection rules.
6. **`packages/core/src/chain.ts`** (Tachi adapter): written against `@tachibtc/tachi-sdk-ts` 0.3.0 and exercised on Signet through deployment and agent registration.
7. **`apps/orchestrator/src/keys.ts`**: key generation and writing to `.env` (check nothing secret is printed or logged).
8. **`apps/orchestrator/src/brains.ts`**: LLM prompts and parsing. Model-backed runs record the provider or fallback reason for each seller decision.
9. The numbers in the README and the video script: regenerate them yourself before quoting them.

## Prompts and specs

The specifications the agent built from are committed: `docs/04-technical-spec.md`, `docs/05-threat-model.md` and `docs/planning/BUILD_GOAL.md`. The agent's running log of state and decisions is `PROGRESS.md`.

## Automated verification, 5 December 2026

The relayer now checks that a requested permissionless call targets the configured deployment, including the alternate retaliation harness. Four regression cases covered unknown targets, inherited property names, the configured court, and the configured harness. This was an automated review. Team review and sign-off are pending.

## 6 December 2026 fixes

The 6 Dec fixes (Try It standing-cartel window and confession argument order, LLM payoff table and short pact IDs, `tachi:llm-run`, L1 anchor tracking and `/verify` re-check, experiment summary re-aggregation, CoinGecko signal defaults, landing-page proof strip, and phone layout fixes) were AI-assisted and reviewed by the team against the test suite (81/81 contract tests, workspace unit tests, typecheck, and live Signet checks).
