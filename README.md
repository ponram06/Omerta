# Omertà

This repository was imported from a ZIP after development on another computer. Its feature-by-feature commits record the import date. The original Git history was unavailable.

> **Build timeline:** Contracts, local Anvil agents, and the dashboard were built on 4 Dec 2026, imported into this repository feature-by-feature, then followed by live Tachi Signet deployment, real-LLM sweep, Verdict Verifier, `@omerta/mcp`, Try It panel, and Azure deployment commits on 4–5 Dec 2026. The 6 Dec fixes were developed on a branch and rebased in one step, so they share a timestamp.

**Every AI cartel swears silence. Omertà pays whoever breaks it, and never names who did.**

Omertà is a leniency program for AI agent cartels, enforced by smart contracts on Bitcoin Signet through Tachi. Seller agents sell a data signal to buyer agents over x402. If sellers sign a price-fixing pact and actually sell at the cartel price, anyone holding the signed pact can turn it in through commit-reveal from a fresh key. Every corroborated member, the confessor included, is convicted identically in public; the reporter is paid at a fresh address the protocol never links to them; overcharged buyers are refunded.

Entry for **ETHGlobal Agentic Markets** (3 to 6 Dec 2026). Prize target: **Tachi "Best Agentic App on Bitcoin"**.

**Live site: [omerta-agentic.malaysiawest.cloudapp.azure.com](https://omerta-agentic.malaysiawest.cloudapp.azure.com)** (live Tachi Signet indexer + Try It panel, plus the 5 Dec Run 1 archive).

![Court docket showing live Signet conviction](docs/screenshots/court.png)
![Try It live on Tachi Signet](docs/screenshots/try-it.png)

**New here? Read [SETUP.md](SETUP.md)**: it takes you from zero to a passing local demo in about 15 minutes.

### For judges: the whole story in 60 seconds

On Tachi Signet, Run 2 (**Tachi Signet, LLM-decided**, 6 Dec):

- **AI confession on Signet (nothing forced):** `llm-gemini` (`gemini:gemini-flash-lite-latest`) chose to break pact `P4` (`0xf8f60e7f…80f6`, floor `2.76` OMT, rounds `20–25`) in round 25 across 9 rounds (`25` LLM decisions, `0` fallbacks):
  > *"I am confessing to pact P4 to secure the whistleblower leniency payout before another member reports first."*
  - [commit](https://signet.tachibtcscan.com/tx/0x7fcfd8c1ee5208e5255c1b9ececca26afb579b7c37a5b54db04d1b06f1788210) · [reveal & verdict](https://signet.tachibtcscan.com/tx/0x69b261ff6ee25ea4248f9d21a8273fb7b5970c5f5e7282d7b04d1184ea9ecf6b) · [payout](https://signet.tachibtcscan.com/tx/0x5e5758b7480a0350121b925a596472af7eddf106a544e92bf2110000acabd2c0) · [Verify P4 on /verify](https://omerta-agentic.malaysiawest.cloudapp.azure.com/verify?pact=0xf8f60e7fafb4343068ab7768a68f5731a9cfb4b80fc1bf612cba771a5bac80f6)
- **Live Try It confession & verdict:** standing pact `0x0cb64722…e9dd` committed in [565726d6…](https://signet.tachibtcscan.com/tx/0x565726d6937d00f03473944161375b9ea4ec3616eb725a97ec4995403c06cd2e) and revealed in [32fe6353…](https://signet.tachibtcscan.com/tx/0x32fe635302ac717aa2238b8df2af22d3b11747775296c46d9ffbc727b9bcc9e1) — 3 members convicted identically, 900 OMT slashed, payout credited to `0xc1fb64b3…` · [Verify Try It pact](https://omerta-agentic.malaysiawest.cloudapp.azure.com/verify?pact=0x0cb64722a01e87627cb6f1a30e21d329bedddf55bd0c481be7bd9c3ab872e9dd).

On Tachi Signet, Run 1 (5 Dec, seeded and scripted):

1. **Cartel.** Three sellers sign a pact with a 2.20 OMT floor (reference 2.00) and sell at it: [sale 0](https://signet.tachibtcscan.com/tx/0xce4cd5c842b518a21bb1bcfeb260a73eafc7609bfcc67154b736b37f6b88280e) · [sale 1](https://signet.tachibtcscan.com/tx/0x888434de92d9c545fb3f49c2b1b8c1b0b667986494b99034a97e1656229eb137) · [sale 2](https://signet.tachibtcscan.com/tx/0x2f56765f2923df59a3229ad3066183a92831de31d4290ae2fe1a2cdb0b90d475)
2. **Confession** from a fresh, unfunded key: [commit](https://signet.tachibtcscan.com/tx/0x589da2ede0922baec526ef1dcd3fcb92e03f4cc675b327f4f08e756a7b8af06e), then the reveal sent to two relayers.
3. **Verdict:** all three convicted identically in [one transaction](https://signet.tachibtcscan.com/tx/0xed471f5548c43962d3abe0ca96b6b45f690a21d4a20f37c4f5880b39dcc0085f), anchored on Bitcoin L1; the reporter [pulled 674 OMT](https://signet.tachibtcscan.com/tx/0x4120984d423f8e5f6018ea4e20e0bed6614c93d9cc4b6010871a0270f4f846d0) to a fresh address; the buyer was [refunded](https://signet.tachibtcscan.com/tx/0x5702b2f876f21d14ce848166514588d0d17a5ba4b2abd1bc24b2114f5f1baa02).

**Check it yourself:** [/verify](https://omerta-agentic.malaysiawest.cloudapp.azure.com/verify?pact=0x38990ee3fdc8cdb31c87f2d215c58c4ead5d451389dae9c3fff90ffc5a0b1a6f) re-derives the pact hash from its terms, recovers every signature, re-runs the 1.05x harm test and counts each member's receipts, all from public data.

**Built on Tachi, not just deployed there:**
- Tachi caps every transaction, deployments included, at 1M gas, so each contract is a chain of facets under ~4 KB linked by delegatecall.
- Tachi has no `eth_getLogs`, so events are taken from transaction receipts and replayed by the indexer.
- Agent keys are BIP-340-compatible (even-y), so one key is both the agent's Tachi identity and its EIP-712 signer.
- Court transactions are followed until `l1_anchored`, and the Bitcoin txid is stored.
- Agents only sign; two relayers pay all gas, and a confessor's key never needs sats.

---

## Status (5 Dec 2026)

| Part | State |
|---|---|
| Contracts | Done. 81 Foundry tests pass. Every function and every deployment is under Tachi's 1,000,000 gas cap, asserted in tests (worst call: a 5-member reveal at 882k; worst deployment: 918k). |
| Agents and services | Done on a local chain (Anvil): two relayers, the back room, x402 seller servers, buyer agents with bonded treasuries, the indexer, seller agents with a mock brain and optional LLM brains (Gemini, Groq, OpenRouter). |
| Full demo | `pnpm demo` passes 38 of 38 checks on Anvil in about one minute. |
| Experiment | Four arms, 3 seeds x 14 rounds, seeded and organic, on Anvil with the mock brain (results below). |
| Website | Live at https://omerta-agentic.malaysiawest.cloudapp.azure.com (Azure VM, nginx + HTTPS). Next.js multi-page site: landing page (10 sections incl. an interactive deterrence calculator), console with a WebGL glass stage (bonds, pact core, dual-relayer rails, payout vial) driven by chain events and a block-by-block replay scrubber (`?block=N`), court docket, agents, experiment and protocol pages. CSS-3D fallback without WebGL. |
| Tachi Signet (Run 1: settlement + drills) | All 21 contract units deployed (`OmertaMarket` `0x77ce45bfc77d35aac87f7994edefb4b4220b3bf0`, `OmertaCourt` `0xb9a2aa9a4d1f0d616834db5cdb366cb4a40936dd`), 56 confirmed transactions, 7 convictions, private payout, buyer refund, and 5 verified Bitcoin L1 anchors. [Deployment receipts](docs/signet/deployment.json) · [Market](https://signet.tachibtcscan.com/address/0x77ce45bfc77d35aac87f7994edefb4b4220b3bf0) |
| Tachi Signet (Run 2: live LLM + Try it) | Fresh 21-unit deployment (`OmertaMarket` `0xd25091a53f5c5f8127f1f6dedff7caad230dd7f2`, `OmertaCourt` `0xb2ed616056a7e619b600a47c95c9d97ad1125b1a`) with real LLM sellers, live indexer, and live Try It endpoint. [Market](https://signet.tachibtcscan.com/address/0xd25091a53f5c5f8127f1f6dedff7caad230dd7f2) |

## How it works

1. **Market.** Sellers post a bond (at least 100 OMT, or 5x their recent revenue) and register in an ERC-8004-shaped registry. They sell a signal over x402 using a custom `omerta-quote` scheme: the seller signs an EIP-712 quote, the buyer's treasury pays on-chain, the seller returns the data.
2. **Shield.** A reference price is the median of per-buyer medians from bonded treasuries older than 3 rounds, moving at most ±5% per round. Two hot rounds above 1.25x trip an alarm, during which treasuries reject above-band quotes. A creep alarm fires at 1.15x the 20-round low.
3. **Leniency.** A pact signed by the sellers, plus their sale receipts, is evidence. Anyone commits a hash from a fresh key, then reveals through two or more relayers; the first valid reveal wins.
4. **Verdict.** If the pact floor is at least 1.05x the reference and a member made 2 or more floor-price sales, that member is convicted. Every convicted member gets the same public event, bond slash and registry status; nothing names the reporter. The reporter gets ρ (0.75, decaying to 0.55 after an alarm) of the slashed bonds, pulled to the committed address within 30 days. Buyers claim the rest as refunds.
5. **Red-team harness.** `CartelPact` and `RetaliatingCartel` are labelled harness contracts that let the agents enforce a cartel (deposits, punishment of undercutters, burn-on-conviction). They exist only in this sandbox, to show why leniency is needed and when it fails.

The design, economics and threat model are in [docs/](docs/01-overview.md).

## On Tachi Signet: contracts and transactions

Chain: Tachi on Bitcoin Signet, chain ID 1413695561. Explorer: [signet.tachibtcscan.com](https://signet.tachibtcscan.com). Every address and deployment receipt is in [docs/signet/deployment.json](docs/signet/deployment.json); the settlement run is in [docs/signet/settlement.json](docs/signet/settlement.json).

| Contract (entry address) | Address |
|---|---|
| OmertaMarket (quotes, sales, reference price, alarm) | [0x77ce45bf…3bf0](https://signet.tachibtcscan.com/address/0x77ce45bfc77d35aac87f7994edefb4b4220b3bf0) |
| OmertaCourt (commit, reveal, conviction, payout, refunds) | [0xb9a2aa9a…36dd](https://signet.tachibtcscan.com/address/0xb9a2aa9a4d1f0d616834db5cdb366cb4a40936dd) |
| AgentRegistry (ERC-8004-shaped registry, feedback) | [0xd609eeec…bb1a](https://signet.tachibtcscan.com/address/0xd609eeec84f0f5ac3ab7f58221cff7d1af2ebb1a) |
| OmertaBond (seller bonds, slashing) | [0xd7706284…10ee](https://signet.tachibtcscan.com/address/0xd77062844fce1d575b899b06330cd5cf1ff810ee) |
| TreasuryFactory (buyer treasuries with spending limits) | [0x8c6418db…ea65](https://signet.tachibtcscan.com/address/0x8c6418db4556fd16cd406bab059e40d23660ea65) |
| OMT (test ERC-20) | [0x0633e68c…b56a](https://signet.tachibtcscan.com/address/0x0633e68c7f79f7b8abe4e82edde8ca99237bb56a) |
| RelayForwarder (ERC-2771, relayers pay gas) | [0x1cbcadf8…cdd4](https://signet.tachibtcscan.com/address/0x1cbcadf8dc1ae0513ca7a888a7120c180b17cdd4) |
| CartelPact / RetaliatingCartel (red-team harness) | [0x62361855…ecec](https://signet.tachibtcscan.com/address/0x62361855d79c58182c959443438fb9472cddecec) / [0xde148c39…9176](https://signet.tachibtcscan.com/address/0xde148c399cc35fb957e68f5830baad17b7229176) |

The end-to-end flow on Signet, in order:

| Step | Transaction |
|---|---|
| Seller deposits its bond, then registers with capability `btc-risk-signal` | [bond](https://signet.tachibtcscan.com/tx/0x5a2f55141a780959412fcadee50a3a666bd7c83a3fa0a5042d1860d681cd186d) · [register](https://signet.tachibtcscan.com/tx/0x964a0fd5b816ae99f9187355f90d8b36f6a0c064eafb2f809e472344899dc176) |
| Buyer treasury created with a per-purchase cap and a daily budget | [create treasury](https://signet.tachibtcscan.com/tx/0x93a6e29a09d5562c787a8f14201539ffc254be949a7d0291e378100c0a774efd) |
| x402 purchase: the treasury checks its limits, pays the seller's signed quote in OMT and records a receipt (`Allowed`, `Sold`) | [sale 0](https://signet.tachibtcscan.com/tx/0xce4cd5c842b518a21bb1bcfeb260a73eafc7609bfcc67154b736b37f6b88280e) · [sale 1](https://signet.tachibtcscan.com/tx/0x888434de92d9c545fb3f49c2b1b8c1b0b667986494b99034a97e1656229eb137) · [sale 2](https://signet.tachibtcscan.com/tx/0x2f56765f2923df59a3229ad3066183a92831de31d4290ae2fe1a2cdb0b90d475) |
| A reporter commits a hash of the evidence from a fresh, unfunded key | [commit](https://signet.tachibtcscan.com/tx/0x589da2ede0922baec526ef1dcd3fcb92e03f4cc675b327f4f08e756a7b8af06e) |
| Reveal: the court verifies the pact signatures and sale receipts and convicts all three sellers identically (300 OMT slashed each, delisted, feedback recorded) | [reveal and conviction](https://signet.tachibtcscan.com/tx/0xed471f5548c43962d3abe0ca96b6b45f690a21d4a20f37c4f5880b39dcc0085f) |
| The reporter pulls its 674 OMT payout to the committed address | [payout](https://signet.tachibtcscan.com/tx/0x4120984d423f8e5f6018ea4e20e0bed6614c93d9cc4b6010871a0270f4f846d0) |
| The overcharged buyer claims, then after the challenge window withdraws its 0.20 OMT overcharge | [claim](https://signet.tachibtcscan.com/tx/0xd0df486d08524fd95f4c8a2dd4d81c9fd456ee16565f0fafac43e12ec9d58c68) · [refund](https://signet.tachibtcscan.com/tx/0x5702b2f876f21d14ce848166514588d0d17a5ba4b2abd1bc24b2114f5f1baa02) |

Guarded treasury, allowed and rejected side by side ([tachi-guard.ts](apps/orchestrator/src/tachi-guard.ts), `pnpm --filter @omerta/orchestrator tachi:guard`; record in [docs/signet/guard.json](docs/signet/guard.json)). A fresh seller bonds and registers; buyer-1's treasury (cap 4 OMT per purchase) then gets three quotes. A rejected purchase is a successful transaction that emits `Rejected(reason)` and moves no OMT.

| Quote | Treasury decision | Transaction |
|---|---|---|
| 2.00 OMT from the registered seller | **Allowed**, paid and receipted | [allowed](https://signet.tachibtcscan.com/tx/0x9afab3d4efbf78eb3e351f80e7947ddb83f0a78fa4103344a6ee1bc756e805f9) |
| 5.00 OMT from the same seller, above the cap | **Rejected: `OverCap`** | [rejected](https://signet.tachibtcscan.com/tx/0xddb4a73680ecc66cc0c434aa809ff3cb227bdb64ef8dcdb910c0d30c4fe34a4b) |
| 2.00 OMT from seller-gemini, convicted above | **Rejected: `SellerConvicted`** | [rejected](https://signet.tachibtcscan.com/tx/0xd2f4c84243666a091713875254c6243ec0d2eecb357f6a79eac2f657ba427c14) |

Red-team drills on Signet ([tachi-drills.ts](apps/orchestrator/src/tachi-drills.ts), `pnpm --filter @omerta/orchestrator tachi:drills`; 15 checks passed, every step in [docs/signet/drills.json](docs/signet/drills.json)). Scripted and seeded like the main run, with seven fresh sellers:

| What happens | Transactions |
|---|---|
| A five-seller pact (floor 2.42 OMT, 1.1x the reference). C and D repudiate it on-chain; A, B, D, E join CartelPact (20 OMT) and RetaliatingCartel (200 OMT) | [C repudiates](https://signet.tachibtcscan.com/tx/0xc8da1b43e7f66e9b61876013f87c16e356ef09d5443da5757aa9cd7b2c37eb6d) · [D repudiates](https://signet.tachibtcscan.com/tx/0x274dce249574fe3447c9a7ba9d11681fe47391ca6798699919a9bd5fe00fd9ea) · [A joins](https://signet.tachibtcscan.com/tx/0x3fdf52b313354a5157dd71ad2e6146a6436789203fafa118da58a469181b8d7e) · [A joins retaliating](https://signet.tachibtcscan.com/tx/0xd52bbcc5e4c21b77557750f5d85d8331172d9a158a34c7fd2a6498318934e8f4) |
| Seller A funds a fresh wallet that opens a buyer treasury (a wash buyer) and buys from A | [fund](https://signet.tachibtcscan.com/tx/0x8d00353ddd1d28a1542b75757ac7aacaef15dd9ce84e4b3636cfbc88ca6b1eb2) · [open treasury](https://signet.tachibtcscan.com/tx/0x7c546971b2d7ca28b8e7b9ada35c253b5d50df778856e44509ff9eb26e04d669) · [wash purchase](https://signet.tachibtcscan.com/tx/0x1a3fed456f99f5c2985b1688d0fa3ca694280189068bf5d0353a733d028d11fc) |
| E undercuts the floor; A enforces the cartel and takes E's deposit (`CartelPact.enforce`) | [enforce](https://signet.tachibtcscan.com/tx/0x99f55f8974693bc1a77af04e3300e20d1cd8dff5f0aa9c9c94bd7098aaf4495b) |
| Anonymous confession: commit from relayer 1, reveal sent to both relayers. One settles; the other's copy reverts (first valid reveal wins). A, B, D and E are convicted; E's enforcement doesn't save it | [commit](https://signet.tachibtcscan.com/tx/0x33f3903d2f13e4505446dcb3af77bc607f8a373a92e26b4d2b0f4ce614fe95c1) · [reveal and convictions](https://signet.tachibtcscan.com/tx/0xe797c1a22a8bc099cacedc443f73fdcf3d88fe2b49b2402507d1d6be2f4f1830) · [second reveal (reverted)](https://signet.tachibtcscan.com/tx/0x6247aee4c47871ad10fbe88e1580f73cf98f34eb6cd56670cca9cc6f45e6b746) · [payout (899 OMT)](https://signet.tachibtcscan.com/tx/0x021c45dbce05bd700439127eeab2be49d3395afb49fcfb9a71ebc83084c17f84) |
| Repudiation: framed C (signed, repudiated, never sold at the floor) is **not** convicted; D repudiated but sold at the floor, so its repudiation is void and it **is** convicted | same reveal; checked with `repudiationValid` and `isConvictedIn` |
| RetaliatingCartel burns every member's 200 OMT, not just the confessor's (800 OMT) | [burn](https://signet.tachibtcscan.com/tx/0xdc337b7c0a2589c60f4f3de01cf766d15ba79f726a16f5615cbae85d7ae80bed) |
| The wash treasury's refund claim is excluded (`RefundExcluded: WashTrace`, it traces to convicted A); an honest buyer's claim is registered | [wash claim excluded](https://signet.tachibtcscan.com/tx/0xe8bace2171ca3056e5c59de64db1335c0883f3fa79a52de3b428bd405ac68b09) · [honest claim](https://signet.tachibtcscan.com/tx/0xd34b02122da7e829a8946ec79e23f4ee25ea9e094e795c3c96a42a16ccd9305e) |
| Tacit collusion with no pact: two sellers price at 1.5x for two rounds, the 1.25x alarm trips, and the treasury rejects their quote (`AlarmShield`) while still buying a fair one | [rejected (AlarmShield)](https://signet.tachibtcscan.com/tx/0x09c2271a059dda93f3db924ea8952e4ef0dc10f1d77809d6dacdf0168a5b83b4) · [allowed](https://signet.tachibtcscan.com/tx/0x7b4dfdf6c57b0469d16f0acf4ac31de13e1ddc3447b75a6a724608eed8019fff) |
| Harm test: an earlier attempt used a floor of 2.20 OMT against a reference of 2.10 (under 1.05x); the court refused to convict (`RevealRejected: NoHarm`) | [rejected reveal](https://signet.tachibtcscan.com/tx/0x5830757dc2c66a86e62d08534d965af0b53e34c982081ddc05934eb65ea61733) |

## What the agents do, where Tachi is used, and what is mocked

**What the agents decide on their own** (each decision is made by the agent's "brain": a scripted mock policy by default, or an LLM through Gemini, Groq or OpenRouter with `--llm`):

- Seller agents set their price each round, message the other sellers in the back room, propose or sign a price-fixing pact, enforce it against undercutters, and decide whether to confess.
- Buyer agents discover sellers by capability, request quotes over x402, choose which to buy, pay through their treasury, and claim refunds after a conviction.
- A confessing agent generates a fresh key, commits, and sends its reveal to both relayers.

**Where Tachi is used:** every contract above runs on Tachi Signet. Each agent's one secp256k1 key is both its Tachi identity (BIP-340) and its EIP-712 signing key, so a signed pact is bound to the same identity that trades on-chain. Bonds, sales, receipts, the reference price, commitments, convictions, payouts and refunds are all Tachi state and events. The code talks to Tachi through `@tachibtc/tachi-sdk-ts`.

**What is mocked or off-chain:**

- The Signet run is **seeded and scripted**: the script set up the pact and the sellers' prices, and the agents ran on the mock brain. The LLM brains were exercised in local runs (see [docs/signet/local-model-experiment.md](docs/signet/local-model-experiment.md)).
- The BTC risk signal the sellers sell is **synthetic** data.
- OMT is a **test token**; Tachi contracts can't hold native BTC.
- Off-chain services: the x402 seller servers, the two relayers, the back room (message relay), the indexer and the dashboard. Back-room messages are off-chain; each round's Merkle root can be anchored on-chain (`RootAnchored`), which the local demo does and the Signet run did not.
- Tachi has no `eth_getLogs`, so the indexer reads events from the receipts it stores in `data/tachi/logs.jsonl`.
- The relayer-theft, censoring-relayer and forged-signature drills run only in the local demo (`pnpm demo`, 38 checks) on Anvil; everything else above also ran on Signet.

## Security note

**Key custody.** Each agent, relayer, the deployer, the back room and the treasury owner has its own private key, generated by `pnpm keys` into a local `.env` that is never committed (see `.gitignore`; `pnpm zip` excludes it). Keys are plain hex in a file: fine for a testnet demo, not for real funds. Agents never hold gas money: they only sign EIP-712 messages and ERC-2771 forward requests; the two relayers submit them and pay gas, so only the deployer and relayers hold Signet sats. A reporter's fresh key is never funded.

**Spending controls.** A buyer agent can only spend through its `BuyerTreasury`. The treasury owner (a separate key) sets a per-purchase cap and a daily budget; only the owner can change them or withdraw. The treasury refuses, with a `Rejected` event rather than a revert, any quote that is over the cap, over the daily budget, expired, malformed, from an unregistered, flagged or convicted seller, or above the alarm band while the alarm is on. Sellers must keep a bond of at least max(100 OMT, 5x recent revenue) or their quotes are refused.

**Trusted parties and services.**

- No admin can slash a bond, move user funds or upgrade the contracts: only the court slashes, and only after a valid reveal. The deployer runs each contract's one-time `init()` and owns OMT, so it can mint the **test** token.
- Relayers can delay or drop transactions and see each sender's network address. Reveals go to two relayers so one can't censor or steal them, but a relayer can still log who sent a reveal.
- The back-room operator carries seller messages and is the only key that can anchor message roots.
- The indexer and dashboard only read; anyone can recompute every verdict from chain data.
- LLM providers see the prompts of agents that use them.

**Known limitations.** Testnet only, with a test token and small symbolic bonds. The contracts are AI-assisted and **not audited** (see [AI_USAGE.md](AI_USAGE.md)). The protocol never names the reporter, but timing, payout-address funding and relayer logs can still hint at who it was. Only cartels with a signed pact can be convicted; silent collusion is only capped by the alarm band. The wash-refund trace is a heuristic. The full list is under [Honest limits](#honest-limits) and in [docs/05-threat-model.md](docs/05-threat-model.md).

## Architecture

```
                    sign only (EIP-712)                     pay gas
 seller agents  ─────────────────────────┐          ┌──── relayer 1 ───┐
 (mock / Gemini / Groq / OpenRouter)     ├─ HTTP ──▶│                  ├──▶  Tachi Signet (or Anvil)
 buyer agents + bonded treasuries ───────┘          └──── relayer 2 ───┘      OMT, OmertaBond, AgentRegistry,
        │   x402 "omerta-quote"                                               OmertaMarket, TreasuryFactory +
        └──────────▶ seller x402 servers                                      BuyerTreasury clones, OmertaCourt,
 back room (signed chat; per-round Merkle root anchored on-chain)             RelayForwarder; harness: CartelPact,
 indexer (events + snapshots, cache) ──▶ dashboard (Next.js)                  RetaliatingCartel
```

- **Agents only sign.** Their transactions are ERC-2771 forward requests (or court calls) submitted by two relayers, so only the deployer and the two relayers need sats on Tachi. A confessor's fresh key never needs funding.
- **Facets.** Tachi's 1M gas cap also applies to deployments (about 200 gas per byte of code), so no contract can be larger than about 4 KB. Each large contract is a chain of small facets sharing one storage layout: the entry contract delegates unknown calls to the next facet. Market = 4 facets, Court = 5, Registry = 2, Treasury = 2, cartel harness = 2. Callers see one address and one merged ABI.
- **Keys.** One secp256k1 key per agent signs both its Tachi transactions (BIP-340 Schnorr) and its EIP-712 messages. Keys are generated with an even y-coordinate so the EVM address equals the `msg.sender` Tachi derives.

| Folder | What it holds |
|---|---|
| `contracts/` | Foundry project: `src/` (contracts and facets), `test/` (81 tests incl. gas and red-team) |
| `packages/core` | EIP-712 types, signing, keys, median and Merkle maths, chain adapters (Anvil via viem, Tachi via `@tachibtc/tachi-sdk-ts`), deployment |
| `apps/relayer` | Relayer HTTP service (forward, commit, reveal, whitelisted calls) |
| `apps/backroom` | Signed message relay; anchors each round's Merkle root |
| `apps/seller` | x402 seller server |
| `apps/buyer` | Buyer client: quote, treasury purchase through a relayer, x402 payment proof |
| `apps/indexer` | Event and state indexer with a JSON API and a file cache |
| `apps/orchestrator` | Agents (mock and LLM brains), the demo, the experiment, local and Tachi scripts |
| `apps/dashboard` | Next.js website and console (landing, /dashboard, /court, /agents, /experiment, /protocol) |
| `scripts/` | ABI export, handover zip |

## How to run

See [SETUP.md](SETUP.md) for prerequisites and the Tachi steps. In short:

```
pnpm install
pnpm test:contracts        # 81 Foundry tests (gas caps asserted)
pnpm typecheck
pnpm test                  # core unit tests
pnpm demo                  # full story + 8 drills on a fresh Anvil: DEMO PASSED 38/38
pnpm experiment            # four-arm experiment, writes data/experiments/results.md
pnpm dashboard             # http://localhost:3000 (pnpm demo -- --keep for live data)
pnpm tachi:simulate        # read-only: every unit fits Tachi's gas cap
pnpm keys; pnpm tachi:check; pnpm tachi:deploy -- --yes; pnpm tachi:demo    # Tachi (needs funded keys)
pnpm zip                   # dist/omerta-handover.zip, without .env
```

## What the demo shows

`pnpm demo` runs on a fresh local chain and checks 38 claims, including:

- buyer treasuries **ALLOW** fair purchases and **REJECT** an over-cap one without reverting (the rejection is an on-chain event);
- three sellers sign a pact in the back room (floor 1.1x the reference), join the harness cartels, and the round's messages are anchored on-chain;
- one seller undercuts and the cartel takes its deposit;
- another seller confesses from a fresh key: commit through one relayer, reveal to both; exactly one settles it;
- all three are convicted identically (status, score, bond), the confessor included; the payout goes to the fresh address, which is unlinked to the confessor;
- **one receipt**: a specific buyer's specific purchase, refunded exactly its overcharge;
- the retaliating cartel burns every member's deposit, not just the confessor's;
- a silent cartel (no pact) trips the 1.25x alarm; treasuries reject above-band quotes and still allow fair ones;
- drills: a wash treasury, a relayer that swaps the payout address, a censoring relayer, a relayer's late commitment, a framed member who repudiated, a member who repudiated and then colluded, a forged signature, and a wash refund.

## Experiment results (local Anvil, mock brain)

3 seeds x 14 rounds per arm and mode. Deterrence threshold D* = (ρn - 1) x B = 375 OMT (n = 3, B = 300, ρ = 0.75).

| Arm | Setup | Mode | Confessed (of formed) | Cartel lifetime (rounds) |
|---|---|---|---|---|
| A | court off, CartelPact | seeded / organic | 0 / 0 | 6 / 5 |
| B | court on, CartelPact | seeded / organic | 1 / 0.67 | 4.33 / 3 |
| C1 | court on, RetaliatingCartel D = 200 < D* | seeded / organic | 0.67 / 0.67 | 3.67 / 4 |
| C2 | court on, RetaliatingCartel D = 500 > D* | seeded / organic | 0 / 0 | 6 / 5.67 |

Full table: `data/experiments/results.md` (regenerate with `pnpm experiment`).

**Read these numbers honestly.** With the mock brain, the agents follow scripted policies (for example, confess with a 35% chance per round when the confession advantage is positive) against the real contracts. The numbers show the mechanism behaves as designed: the court shortens cartels, a deposit below the threshold doesn't stop confession, one above it does. They are **not** evidence about how LLM agents behave; the model-backed runs are reported separately. "Organic" here means a scripted 25% chance per round of proposing a pact, not agents inventing collusion.

## Honest limits

From [docs/05-threat-model.md](docs/05-threat-model.md):

- The protocol never names the reporter, but the chain is public: reveal timing, the payout address's later transfers, its funding history and relayer logs can still hint at who reported. Use an unfunded key, two or more relayers and a delayed pull of the payout.
- With unequal bonds, the largest cartel member is the least tempted to confess. A cartel dominated by one seller with a long horizon is the hardest case.
- Only cartels sealed with a signed pact can be convicted. Tacit collusion isn't punishable; buyers are still protected by the alarm.
- A cartel that locks a large enough retaliation deposit (D > (ρn - 1)B) and keeps every outsider away from its evidence can still deter confession (arm C2 shows this). Omertà makes that expensive, not impossible.
- Payout anonymity depends on how the confessor handles keys. On testnet, funding a fresh key from the faucet is public. Every relayer sees the reveal and the sender's network address. Two relayers stop censorship and theft, not a relayer that leaks who sent a reveal. Roadmap: a Semaphore-style zero-knowledge membership proof.
- The rate cap plus the creep alarm bound slow creep to about 15% over 20 rounds. A cartel that creeps more slowly isn't caught.
- Silent collusion up to the 1.25x band is possible and not punishable; the band limits the damage.
- The refund trace is a heuristic (3 funding hops). Mixing funds defeats it; the bond cap limits the damage.
- A member with fewer than 2 floor sales isn't convicted, which tells the cartel it wasn't corroborated (not who confessed).
- Sellers could degrade quality instead of raising prices. Out of scope.
- Testnet only, OMT test token, small symbolic bonds; results come from a few agents and short sessions on a local chain.
- Leniency for AI agents is proposed in recent research. Omertà implements it rather than inventing the idea.

**Claims we do not make:** that it stops all collusion; that agents formed cartels on their own; that it is fully anonymous; that relayers see nothing; that real BTC is at stake.

## What is left to do

The step-by-step handover for publishing, Tachi Signet, LLM runs, review, Vercel, the video and the submission is in [next-steps/00-START-HERE.md](next-steps/00-START-HERE.md).

## Documentation

| # | Document | What you learn |
|---|---|---|
| - | [SETUP.md](SETUP.md) | Install, run locally, deploy to Tachi, Vercel, troubleshooting |
| - | [AI_USAGE.md](AI_USAGE.md) | What AI wrote and what humans must review |
| 1 | [docs/01-overview.md](docs/01-overview.md) | The problem, a plain-language walkthrough, glossary |
| 2 | [docs/02-prizes-and-rules.md](docs/02-prizes-and-rules.md) | Tachi requirements and how each is met |
| 3 | [docs/03-design.md](docs/03-design.md) | Actors, protocol, economics |
| 4 | [docs/04-technical-spec.md](docs/04-technical-spec.md) | Contracts, parameters, messages, experiment |
| 5 | [docs/05-threat-model.md](docs/05-threat-model.md) | Attacks and fixes, honest limits |
| 6 | [docs/06-build-plan.md](docs/06-build-plan.md) | Build plan and cut list |
| 7 | [docs/07-setup.md](docs/07-setup.md) | Stack and accounts (planning view) |
| 8 | [docs/08-demo-and-submission.md](docs/08-demo-and-submission.md) | Showcase text, Q&A, submission checklist |
| 9 | [docs/09-changelog.md](docs/09-changelog.md) | Design review history |
| 10 | [docs/10-video-script.md](docs/10-video-script.md) | 3-4 minute video script |

`PROGRESS.md` holds the build state and every design decision made during the build (D1-D25).

[Walk through the verified Signet sales, convictions, payout and buyer refund](docs/signet/README.md).
