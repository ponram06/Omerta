# Omertà: Setup, stack and accounts

Part 7 of 9 in the Omertà documentation. Start at the project's `README.md` if you're new.

## Setup, stack and accounts

Everything runs on test networks and free tiers, so the budget is $0.

**Do first:**

- Claim Signet funds from the Tachi faucet for the deployer, 3 sellers, 2 buyers and two relayers.
- Join the Tachi Telegram channel for support.
- Check that `omerta` is free on GitHub, npm and the ETHGlobal showcase.
- Create the public repo; commit SPEC.md and AI_USAGE.md first.

**Accounts (all free):** Google AI Studio (Gemini), Groq (Llama), OpenRouter or GitHub Models (third vendor), Vercel.

**Wallets, one key per role:** deployer, back-room operator, relayer x2, seller x3, buyer x2 (each with its own treasury owner key). Confessors generate fresh keys at confession time.

| Part | Choice |
|---|---|
| Language | TypeScript (Node), pnpm workspaces |
| Shared library | `packages/core`: EIP-712 types, signing, round maths, median, Merkle root |
| Contracts | `contracts/`: Foundry; first deploys through Remix on Tachi |
| Tachi access | `@tachibtc/tachi-sdk-ts` with viem for encoding |
| Seller | `apps/seller`: x402 server, agent loop, tools |
| Buyer | `apps/buyer`: agent loop, treasury client |
| Back room | `apps/backroom`: message relay and root anchoring |
| Relayer | `apps/relayer`: forwards commit and reveal from fresh keys; run two instances under different keys |
| Indexer | `apps/indexer`: polls events, caches state (respects the ~60 reads/minute limit) |
| Dashboard | `apps/dashboard`: Next.js on Vercel |

**Rules that can disqualify you:**

- All project work starts after kickoff; disclose libraries and starter kits.
- Commit often; a few large commits or a missing history can disqualify.
- Document AI-generated or AI-assisted files in AI_USAGE.md; commit specs and prompts.
- Keys go in a `.env` listed in `.gitignore`; the repo is public.

---

**Next:** [Demo, showcase and submission](08-demo-and-submission.md)
