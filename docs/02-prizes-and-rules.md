# Omertà: Prizes, rules and sponsor fit

Part 2 of 9 in the Omertà documentation. Start at the project's `README.md` if you're new.

## Sponsor fit

### Tachi: Best Agentic App on Bitcoin ($1,000 / $500 / $250)

The brief: AI agents discover services, transact, and act with verifiable safeguards. Deploy on Bitcoin Signet and show a working end-to-end flow.

| Tachi asks for | Omertà delivers |
|---|---|
| Smart contract deployed with Tachi on Bitcoin Signet | Eight contracts on Signet, each linked on the explorer |
| Working end-to-end flow | Register, buy over x402, pact, enforce, commit, reveal, convict, private payout, refund, all on-chain |
| A2A payments: x402 on Tachi, paid in a test ERC-20 | Sellers answer 402 with a signed quote; buyers pay in OMT |
| Stretch: spending limits, payment receipts, usage-based billing | Treasury caps and daily budget; `Sold` receipts; per-request pricing |
| Discover and hire: ERC-8004 registration, discovery by capability, invoke, record feedback | AgentRegistry with `findByCapability`; feedback written on every conviction |
| Stretch: ERC-8183-style escrow with an evaluator | Not built (planned as JobEscrow with OmertaCourt as evaluator; cut for time) |
| Guarded agentic DeFi: one allowed and one rejected action | Treasury allows fair purchases and rejects overpriced or flagged sellers |
| Stretch: independently verifiable evidence for model decisions | Every quote, pact, message root, commitment and verdict is signed and checkable by anyone |

**Why Bitcoin (M4):** each agent has one secp256k1 key. It signs the agent's Tachi transactions (BIP-340 Schnorr) and its EIP-712 pact signatures, so a pact is bound to the agent's Bitcoin identity, and every conviction settles on a chain secured by Bitcoin. The court's logic is portable Solidity, and we say so. The Bitcoin-specific value is the shared agent identity and settlement, plus Tachi's agent-payment ecosystem.

**Why it stands out in this track:** many entries will copy Tachi's own examples (a BTC risk signal over x402, "register two agents", a mock vault). Omertà uses all three inside one story with a villain, a betrayal nobody can trace, and measured results across four experiment arms.

### ENS (optional, cut first)

Only if the Tachi core is finished **and buyers discover sellers by resolving ENS names**, so a pruned name visibly stops purchases (M5):

- each seller gets a subname such as `gemini.sellers.omerta.eth` on Sepolia, with ENSIP-26 records;
- a conviction prunes the seller's subname and a replacement seller is spawned.

### Not targeted

- Hedera (not targeted; Doomsday is a separate team).
- Uniswap (no integration).
- ParticleCS (different chain).

At most 3 partner prizes per project.

## Submission checklist

- [x] Contracts deployed on Tachi Signet with explorer links in the README
- [x] At least one ALLOWED and one REJECTED treasury transaction linked
- [x] A `CartelPact.enforce` transaction linked
- [x] Commit, then reveal, then all members convicted (identical public state), then a private payout, linked
- [x] RetaliatingCartel burning everyone equally, linked
- [x] A repudiation that protects a framed seller, linked
- [x] A wash-refund exclusion, linked
- [x] Alarm, then treasury shield, linked
- [x] Live, non-localhost demo link
- [x] Public repo with frequent commits; README with setup, architecture, prior work, economics table, limits
- [x] AI_USAGE.md and committed specs and prompts
- [ ] Results tables: four arms, Signet runs, labelled local sweep
- [ ] Video 2-4 min, own voice, at least 720p
- [ ] Partner pick: Tachi (plus ENS only if built and agreed with the team)
- [ ] Every link checked while logged out


## ETHGlobal event rules that apply to every entry

| Rule | What it means for the team |
|---|---|
| **Timeline** | Hacking 3 Dec 22:30 IST to **6 Dec 22:30 IST** (no late entries). Finalist live judging Mon 7 Dec: 4-minute demo plus 3-minute Q&A. Closing 10 Dec. |
| **One project per team, one team per person** | This team builds only this project. Don't share members with the other three teams. |
| **From Scratch** | All project work starts after kickoff. No prior project code, designs or assets. Public libraries and starter kits are fine if disclosed. Pre-kickoff planning documents live in `docs/planning/`; disclose them, and ask ETHGlobal in Discord whether they count as designs. |
| **Version control** | Commit often, with small commits. A huge single commit or a missing history can disqualify. |
| **AI use** | Keep `AI_USAGE.md`: which files and assets AI generated or assisted. Commit spec files, prompts and plans. AI must assist, not build the whole thing; without meaningful human work, the entry can lose partner and finalist eligibility. |
| **Partner prizes** | Pick at most 3 partners at submission. Several tracks from one partner count as one pick. |
| **Video** | 2-4 minutes (rejected otherwise), at least 720p, your own voice. No text-to-speech or AI voice, no speed-up, no phone recording, no music with captions instead of talking. Intro under 20 seconds, at most 4 bullets per slide. |
| **Judging** | Technicality, Originality, Practicality ("could the target audience use it today?"), Usability (UI/UX/DX), WOW. Round 1 is an async read of the video, README and showcase text; roughly the top 20% go to live judging. Partners judge separately. |

---

**Next:** [Design and mechanism](03-design.md)
