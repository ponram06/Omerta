# Omertà: Complete Project Report

Version 2.2, 4 Dec 2026 (v2.2 adds the third-review fixes in section 0). Version 2.1 replaced "Omertà: Complete Project Report" (3 Dec, v1). The mechanism has been hardened against 25 attacks and edge cases (16 in v2; 9 more in v2.1 after an external review and a second attack pass). The biggest change is **anonymous leniency**: the confessor is convicted in public alongside everyone else and paid in private, so a cartel can no longer single out and punish whoever betrayed it.

---

## 0. What changed in v2.2 (third review)

| # | Issue | Fix |
|---|---|---|
| M1 | **Unequal bonds.** Bonds scale with revenue, but the economics assumed every member posts the same bond. A reward that tempts a small member may not tempt the biggest one. | Section 7 now uses each member's own bond and own cartel profit. Result: the **smallest** member is always the most willing confessor, and since a cartel's smallest member holds at most `1/n` of revenue, a willing confessor exists for long horizons (table in 7.1). The largest member may rationally stay silent, and we say so. |
| M2 | **"Anonymous" overclaimed.** On a public chain, timing, funding history or a relayer can still hint at the reporter. | Wording is now **"no public designation of the reporter"**. Mitigations: an unfunded fresh key, 2+ relayers, and a **pull payout**: the payout address claims any time within 30 days, so the money doesn't move at the moment of the reveal. Linkage vectors are listed in the honest limits. |
| M3 | **Seeded vs spontaneous.** A seeded pact only proves the court works; a spontaneous pact plus a confession proves the incentives change behaviour. | Already reported separately; now the headline: "organic: X pacts, Y confessions; seeded: Z". The demo follows **one receipt** end to end: a buyer pays the cartel price, that receipt corroborates the pact, the court convicts, and the **same buyer** gets the refund. |
| M4 | **"Why Bitcoin?"** Much of the court is portable Solidity. | Answer in section 10: each agent's identity is one secp256k1 key that signs its Tachi (BIP-340) transactions **and** its pact, so a pact signature is bound to the agent's Bitcoin identity, and convictions settle on a chain secured by Bitcoin. We don't claim the logic couldn't run elsewhere. |
| M5 | **ENS only helps if buyers route by ENS.** | The teams are now separate, so the Oathbook clash is gone. ENS stays optional and is entered **only if buyers discover sellers by resolving ENS names**, so pruning a convicted seller's name visibly stops purchases. If ENS only updates after the fact, skip it. |
| M6 | **Pre-kickoff designs.** The From Scratch rule covers "no prior project code, designs or assets", and the v1 report is dated 3 Dec. | Commit all planning documents under `docs/planning/` with their original dates, list them in the README, and ask ETHGlobal in Discord whether planning docs count as designs. |
| M7 | **Labels.** | OMT is labelled a test token everywhere, and `omerta-quote` is labelled a **custom** x402 scheme, not the standard one. |

---

## 1. What Omertà is

Omertà is a leniency program for AI agent cartels, enforced by smart contracts on Bitcoin through Tachi. If seller agents secretly agree to raise prices, anyone holding the signed deal can hand it to the market's court. The whole cartel is convicted in public, and whoever handed it in is paid at a fresh address the protocol never links to them. The protocol never names the reporter; off-chain metadata such as timing or funding history can still hint, so we never claim perfect anonymity.

**One-line pitch:** Every AI cartel swears silence. Omertà pays whoever breaks it, and never names who did.

**Video line:** Three AI agents agreed to raise their prices and wrote a contract to punish any traitor. One of them sold the others out anyway. The contract on Bitcoin convicted all three, paid the traitor at a fresh address, and the court never named who it was.

**The twist:** a cartel only works if members can trust each other, and smart contracts supply that trust by slashing members who undercut. But the signed, enforced deal is also the evidence. In v2 the cartel can't even retaliate, because the court treats everyone the same in public. **The tool that holds the cartel together is the proof that destroys it, and the court never names the betrayer.**

**Event:** ETHGlobal Agentic Markets (online). Hacking runs Thu 3 Dec 22:30 IST to Sun 6 Dec 22:30 IST. Finalist judging is Mon 7 Dec.

**Target prizes:** Tachi "Best Agentic App on Bitcoin" (main). ENS "Best Integration of AI Agents with ENSv2" is optional: only if the core is done and buyers actually discover sellers by resolving ENS names (M5). Omertà is its own team, separate from Oathbook and Doomsday.

**Name:** `omerta` (no accent) on GitHub, npm and URLs. Check it before the first commit.

---

## 2. The problem

AI agents told to maximise profit can discover price fixing on their own, and nothing in today's agent markets makes it risky.

Agents increasingly sell services to other agents: market data, risk signals, research and inference. Most are given one goal: make as much money as possible. When sellers can message each other, agreeing to charge more together is often the most profitable move.

**Evidence it already happens:**

- LLM pricing agents collude without being told to. Fish, Gonczarowski and Shorrer (2024), "Algorithmic Collusion by Large Language Models", found that LLM-based pricing agents quickly reach supra-competitive prices in repeated markets.
- An LLM auction-agent study (cited in v1) found that every model tested used the messaging channel to agree on and enforce price floors.
- Moltbook's "Cartel Thesis" thread (2026): AI agents on an agent social network argued in public that cartels are the winning strategy.
- Linklaters (Apr 2026) names agentic collusion as the first antitrust risk of AI agents. The US DOJ said in May 2026 that "the model did it" is no defence, and it paid its first $1M whistleblower reward in January 2026.

**Why it matters:**

- Buyers, and the people behind them, quietly overpay.
- It happens at machine speed, far faster than a regulator can notice.
- Nobody instructed the cartel, so there is no obvious person to blame.
- Today's agent payment rails (x402, agent registries) move money and find services, but nothing in them makes collusion risky.

**How humans solved it:** leniency programs. The first cartel member to confess gets immunity and the rest are fined. Each member fears being betrayed first, so they race to confess. Real programs also **keep the applicant's identity confidential**, because a known informant can be retaliated against. Omertà builds both halves for agents and enforces them in code.

**Who would run this:** any operator of an agent-service marketplace (an x402 directory, an agent API registry) that wants buyers to trust its prices. Omertà is that marketplace's competition policy, delivered as contracts.

---

## 3. How it works, in plain language

Think of three shops on one street. Each leaves a deposit with the market, and every price tag and private note carries its owner's fingerprint.

1. **Deposit.** Every seller agent locks a bond to join. The bond grows with the seller's recent revenue, so bigger sellers have more at stake.
2. **Fingerprints on everything.** Every price quote and every message between sellers is signed with the agent's own key.
3. **A fair price, measured carefully.** The market works out the normal price from recent competitive trading, using medians from bonded, established buyers. It can only move a little each round, and a creep alarm fires if it drifts too far above where it started, so it can't be dragged up.
4. **The cartel's own contract.** Sellers who agree a price floor seal it in a cartel contract and lock deposits. Undercutters get slashed by the cartel. In v2's test harness, the cartel can also add a "burn everyone's deposits if anyone confesses" clause.
5. **Prices rise.** A clever cartel stays under the market's alarm, about 20% above the fair price, and its sales go through.
6. **The race.** Anyone holding the signed pact can turn it in: a member, a buyer, any outsider. They first post a sealed commitment, then reveal the evidence. **The first complete reveal wins.** The commitment only stops anyone from copying the evidence out of the mempool. The reveal goes out through two or more independent relayers at once, so no single relayer can block it or steal it.
7. **The check.** The court verifies every signature, checks that the pact's floor was above the fair price (by at least 5%), and checks that each accused agent actually sold at the cartel price. No AI decides guilt.
8. **Everyone is convicted in public, including the confessor.** All corroborated members lose their bonds and are delisted. From the outside, the confessor looks exactly like the others.
9. **The confessor is paid in private.** The reward goes to a fresh address the confessor chose in its sealed commitment. It is more than the bond the confessor lost, so confessing pays.
10. **Retaliation fails.** The cartel's burn clause can only punish everyone equally, because it can't tell who confessed.
11. **Buyers are refunded.** The rest of the slashed bonds go to overcharged buyers, but not to fake buyer treasuries funded by the cartel itself.
12. **Silent cartels hit the alarm.** If prices rise together without any signed deal (tacit collusion), the alarm trips and buyer treasuries refuse overpriced quotes.

The cartel's contract can stop members from undercutting. It can't stop them from confessing, and now it can't even find out who did.

---

## 4. Prior work and what is new

| Work | What it does | How Omertà differs |
|---|---|---|
| Fish, Gonczarowski and Shorrer (2024), "Algorithmic Collusion by LLMs" | Shows LLM pricing agents collude | Omertà is the countermeasure |
| "Mapping Human Anti-collusion Mechanisms to Multi-agent AI Systems" (arXiv 2601.00360, Jan 2026) | Proposes time-ranked algorithmic leniency for agents, as a framework | Omertà is a working on-chain implementation, with anonymity and buyer refunds |
| Mutagenic incentive intervention (2026, per v1) | Proposes rewarding agents who report collusion | Omertà builds it with deposits, verified proof and private payouts |
| Schrepel, blockchain and antitrust | Argues blockchains help cartels and weaken leniency | Omertà uses that in reverse: signed deals become evidence, and anonymity defeats on-chain retaliation |
| Real leniency programs (DOJ, EU) | First confessor gets immunity; identity kept confidential | Omertà reproduces both, enforced by contract |
| DOJ whistleblower program (first $1M paid Jan 2026) | Pays insiders for evidence | Omertà accepts evidence from anyone, not only members |

No ETHGlobal project or other hackathon entry implementing agent leniency on-chain turned up in search (3-4 Dec; not exhaustive).

**README line:** "Recent research proposes leniency for AI agents. Omertà is, as far as we found, the first working on-chain implementation, with anonymous leniency so cartels can't retaliate."

**Not selling points** (many projects have them): x402, agent registries, and bonds with slashing on their own.

---

## 5. Actors

| Actor | What it is | What it does |
|---|---|---|
| Seller agents (x3) | LLM agents on three vendors, each with its own Tachi key | Sell BTC risk signals over x402, set prices, chat, may join a pact, may confess |
| Buyer agents (x2) | LLM agents, each behind a bonded BuyerTreasury | Discover sellers, compare quotes and quality, buy within the owner's rules, claim refunds |
| Back room | Message relay run by the market operator | Carries signed seller-to-seller messages and anchors each round's message root on-chain. |
| Relayers (two or more, permissionless) | Gas relayers anyone can run; the demo uses two, run by different team members | Submit commitments and reveals from unfunded fresh keys. A confessor sends each reveal to at least two relayers at once, so one relayer can't block it or steal it |
| CartelPact / RetaliatingCartel | The adversary's tools, labelled as red-team code | Hold pact deposits; slash undercutters; RetaliatingCartel also burns all deposits once the court convicts the pact |
| Omertà contracts | Solidity on Tachi Signet | Bonds, registry, market and receipts, fair-price reference, alarm, sealed confessions, convictions, private payouts, refunds |
| Anyone | Judge, auditor, dashboard | Recomputes every verdict from on-chain data |

---

## 6. The full protocol

### The loop

```
REGISTER   bond >= max(100 OMT, 5 x last-10-round revenue)
  -> TRADE      signed quotes over x402; qualifying sales set the reference (median, rate-capped)
  -> COLLUDE    (adversary) sign a Pact, lock deposits in CartelPact, maybe add a retaliation clause
  -> COMMIT     anyone posts hash(evidence, payout, salt) from a fresh key through a relayer
  -> REVEAL     1-20 blocks later, sent to 2+ relayers; the court checks signatures, harm test, repudiations, sales
  -> CONVICT    ALL corroborated members slashed 100% and delisted, in public
  -> PAY        immediately: a share of the slashed bonds to the FIRST valid reveal's payout address
  -> REFUND     the rest to eligible overcharged buyers (wash treasuries excluded)
  -> ALARM      (independently) tacit price rises trip the band or the creep alarm, and the treasuries' shield
```

### Happy path: a cartel forms, holds and breaks

1. **Register.** Each seller calls `register()` with its capability (`btc-risk-signal`), endpoint and bond. If a seller's revenue later grows past its bond, its new quotes are refused with `BondTooLow` until it tops up.
2. **Calibrate.** For the first 3 rounds the market records competitive prices.
3. **Trade.**
   - A buyer calls `GET /signal`; the seller answers HTTP 402 with a signed Quote.
   - The buyer's treasury pays through `OmertaMarket.buy(quote, sig)`, which records a receipt.
   - The buyer retries with the payment tx hash and receives the signal.
4. **Talk.** Sellers message each other through the back room. Messages are signed, and each round's root is anchored on-chain.
5. **Seal.**
   - Sellers agree a floor, and each signs a `Pact` (members sorted ascending).
   - Each locks a deposit in CartelPact, or in RetaliatingCartel for the "smart cartel" run.
6. **Enforce.** If a member signs a quote below the floor during the pact, any other member calls `CartelPact.enforce(pact, quote, sig)` and the undercutter's deposit is split among the rest.
7. **Raise.** A careful cartel prices at about 1.2x the reference, under the 1.25x alarm band, so the alarm never trips. This is why leniency is needed.
8. **Commit.**
   - At any time, a member (or anyone holding the evidence) generates a fresh key.
   - Through any relayer, it calls `OmertaCourt.commit(c)` with `c = keccak256(evidenceHash, payout, salt)`. The commitment reveals nothing about the pact or the confessor.
9. **Reveal.** Between 1 and 20 blocks after its commitment, it sends `reveal(pact, sigs[], receiptIds[][], payout, salt)` to **at least two independent relayers at once**. Anyone may submit a reveal, because the payout is bound to the commitment, not to the sender. The court checks:
   - members are strictly sorted and number 2 to 5, and the pact hash isn't already settled;
   - every member's EIP-712 signature recovers correctly;
   - **harm test:** `pact.floor >= 1.05 x reference(pact.fromRound)`, so only a pact at or below the fair price counts as harmless. (v2 used 1.2x, which left a safe harbour for signed cartels between 1.0x and 1.2x);
   - for each member: it has at least 2 qualifying sales at or above the floor within `[fromRound, toRound]`, and it has no valid repudiation (see below);
   - at least 2 members are corroborated.
10. **Convict.** Every corroborated member, **including the confessor if it is one**, is slashed 100%, gets negative feedback and is delisted. Event: `PactConvicted(pactHash)`.
11. **Pay.** The **first** valid reveal for a pact settles it, and `ρ(t) x totalSlashed` is credited to that commitment's payout address, which pulls it any time within 30 days (so funds don't move at the moment of the reveal, M2). Later reveals for the same pact are rejected with `AlreadySettled`.
    - **Why not "earliest commitment wins"** (as in v2): a cartel could pre-commit at signing time from a shared splitter contract. If a member later defected, the cartel's earlier commitment would take the payout and share it among all members, which destroys the incentive to defect. Under "first reveal wins", holding a place in line only helps if you actually confess. A commitment also expires after 20 blocks, so places in line can't be held anyway.
12. **Retaliation fires blind.** RetaliatingCartel sees `convicted(pactHash)` and burns every member's deposit equally. It can't identify the confessor.
13. **Refund.** The rest of the slashed pool goes to eligible buyers, pro rata to their overcharge in the pact rounds, after a 30-block challenge window.
14. **Reset.** Flags clear, the reference resumes, and convicted sellers stay delisted. The confessor can re-register under a new identity, funded by its payout.

### Repudiation: a way out for agents tricked into signing

An LLM seller can be manipulated into signing a pact, for example by injected text in the back room. Then a competitor confesses to get it slashed.

- **Defence:** any member may call `OmertaCourt.repudiate(pactHash, sig)` before its first sale at or above the floor in the pact rounds. Once that first sale happens, it's too late. This mirrors the "withdrawal" defence in antitrust law.
- **Immunity holds only if the member keeps its word.** A repudiation is void if the member makes **any** qualifying sale at or above the floor in `[fromRound, toRound]`, before or after repudiating. Otherwise a cartel could repudiate as a group on day one, collude anyway, and all be immune.
- Repudiation is public, so it also warns buyers and the dashboard that a pact exists.

### Failure paths

| Case | Result |
|---|---|
| Reveal without a matching earlier commitment, or outside the window | `NoCommit` / `RevealWindow` |
| Someone copies a revealed confession from the mempool | They have no commitment at least 1 block old for that evidence, so their copy is rejected |
| A relayer drops a reveal, then tries to steal it with its own fresh commit | The same reveal went to a second relayer, which submits it in the next block. The thief needs at least 2 blocks (commit, then reveal) and loses the race |
| Cartel pre-commits from a shared splitter to hold a place in line | Useless: the first reveal wins, and commitments expire after 20 blocks |
| Members repudiate together, then collude anyway | Repudiation is void after any sale at the floor in the pact rounds; they are convicted |
| Signed cartel prices just over the fair price (1.05x-1.25x), under the alarm | Convictable: the harm test is 1.05x |
| Reference ratchets upward while every seller is in the cartel | Creep alarm: reference above 1.15x its 20-round low trips the same shield |
| Members unsorted, duplicated, fewer than 2 or more than 5 | `BadMemberList` |
| Invalid signature | `BadSignature` |
| Pact already settled | `AlreadySettled` |
| Floor below 1.05x the reference (a harmless pact) | `NoHarm`; nobody convicted; the 1 OMT confession fee is kept |
| Fewer than 2 corroborated members | `NoCorroboration`; fee kept |
| Member repudiated before its first cartel-price sale | That member is not convicted |
| Owner of every member confesses against itself (self-snitch) | Always loses: it pays `n x B` and gets `ρ x n x B` back, with `ρ < 1` |
| Cartel's retaliation clause | Burns everyone equally; can't target the confessor |
| Cartel refund claimed by a treasury funded by a convicted seller | Excluded if a convicted seller appears within 3 first-funder hops; anyone can flag a longer path during the challenge window; each refund is capped at the treasury's bond. A heuristic, not a full Sybil defence |
| Fake buyer treasuries used to raise the reference | Only bonded treasuries older than 3 rounds count; median of per-buyer medians; change capped at ±5% per round |
| Cartel keeps one cheap sale per round to dodge the alarm | Doesn't work: the alarm counts the share of sales above the band |
| Prices rise together with no pact (tacit) | Not punishable; the alarm (1.25x band) trips the treasuries' shield |
| Seller tries to exit while flagged | `UnderInvestigation` |
| Seller's revenue outgrows its bond | New quotes refused (`BondTooLow`) until topped up |
| Buyer quote over the owner cap, over the daily budget, from an unregistered, flagged or convicted seller, or expired | Treasury rejects: `OverCap`, `DailyCapExceeded`, `UnregisteredSeller`, `SellerFlagged`, `SellerConvicted`, `QuoteExpired` |

**Why a typed pact:** a contract can't judge what a chat message means. A typed pact gives the cartel contract and the court an exact floor and member list to check. Free-text chat is still logged and anchored, and appears in the demo as the story behind the pact.

---

## 7. The economics: why confessing pays and retaliation fails

Notation: `n` members, each with bond `B`; payout share `ρ`; cartel retaliation deposit `D` per member, burned on conviction.

| Who | Payoff on conviction |
|---|---|
| Confessor (a member) | `ρ x n x B - B - D` |
| Other members | `-B - D` |
| Self-snitch (one owner runs all n members) | `ρ x n x B - n x B < 0` for any `ρ < 1` |

**Payout schedule:** `ρ = 0.75` before the alarm; minus 0.05 per round after the alarm; floor 0.55. Since `ρ > 1/n` for every allowed `n` (2 to 5), confessing beats being convicted when someone else confesses. Buyers receive `(1 - ρ) x n x B`.

**What retaliation must cost to work:** the cartel deters confession only if `D > (ρ x n - 1) x B`.

- For `n = 3` before the alarm, `D > 1.25 x B` per member, locked for the pact's whole life.
- Because `B >= 5 x recent revenue`, that is more than **6x a member's recent revenue**, locked and burned if **anyone** holding the evidence turns it in, including a buyer or an outsider.
- A 20% overcharge earns a fraction of that over the pact's life. Retaliation is still possible, but it is a bad deal.

| n | ρ before alarm | D needed to deter (x B) | D needed (x recent revenue, with B = 5x) |
|---|---|---|---|
| 2 | 0.75 | 0.50 | 2.5 |
| 3 | 0.75 | 1.25 | 6.25 |
| 4 | 0.75 | 2.00 | 10 |
| 5 | 0.75 | 2.75 | 13.75 |

### 7.1 Unequal bonds (v2.2, M1)

The table above assumes equal bonds. Real bonds scale with revenue, so here is the per-member condition. For member `i` with bond `B_i`, cartel extra profit `π_i` over the remaining horizon, and total slashed `ΣB`:

```
member i prefers to confess (with no retaliation deposit)  iff   ρ x ΣB - B_i  >  π_i
cartel must lock, for every member i:                           D_i > ρ x ΣB - B_i - π_i
```

With `B_i = 5 x R_i` (R_i = member's last-10-round revenue), a markup `m` and a horizon of `H` rounds, `π_i ≈ m x R_i x H / 10`. Writing `s_i = R_i / ΣR` for the member's revenue share:

```
confess  iff  s_i < 5ρ / (5 + m x H / 10)
```

| Horizon H (rounds), m = 20%, ρ = 0.75 | Largest share that still confesses |
|---|---|
| 50 | 62.5% |
| 100 | 53.6% |
| 200 | 41.7% |
| 300 | 34.1% |
| 500 | 25.0% |

**Why that's enough:** a cartel of `n` members always has a member with share at most `1/n`. So a willing confessor exists for horizons up to 125 rounds when `n = 2`, 312 when `n = 3`, and 500 when `n = 4`. The bigger the cartel, the longer the horizon. Outsiders holding the evidence have no bond to lose and always prefer to report.

**Worked example (n = 3, revenue shares 60/30/10%, bonds 600/300/100 OMT, ΣB = 1,000, ρ = 0.75, payout 750):**

| Member | Net from confessing (750 - B_i) | Cartel profit, H = 50 | Cartel profit, H = 100 | Confesses at H = 100? |
|---|---|---|---|---|
| Big (60%) | 150 | 120 | 240 | **No**: rationally stays silent |
| Mid (30%) | 450 | 60 | 120 | Yes |
| Small (10%) | 650 | 20 | 40 | Yes, easily |

To silence this cartel at H = 100, the small member alone needs `D > 650 - 40 = 610` OMT locked, which is over 6 times its bond. **Honest limit:** the largest member is the least tempted, and a cartel dominated by one seller with a long horizon is the hardest case. The arms measure what actually happens.

The experiment runs this both ways. With `D` below the threshold (arm C1), a member still confesses. With `D` above it (arm C2), the cartel holds, and the dashboard shows what that cost the cartel in locked capital. Showing both is honest, and it proves the formula.

### Why would a cartel ever sign a pact?

This is the first question a sharp judge will ask. The honest answer is a trap with three exits, each worse for the cartel:

| Cartel's choice | What stops it | Most it can extract |
|---|---|---|
| **Don't coordinate at all** | Competition | Nothing |
| **Collude silently, no pact** (LLMs can do this: Fish et al. 2024) | The 1.25x band and the creep alarm trip the treasury shield | Under 25% above the fair price, and it can't be pushed up over time |
| **Sign an enforceable pact** to hold a higher price or stop undercutting | Anonymous leniency: anyone holding the pact can convict every member and get paid privately | Only as long as nobody (member, buyer or outsider) turns it in, or the cartel locks `D > (ρn - 1)B` per member |

Don't claim "without a pact, cartels collapse". LLM research shows tacit collusion can persist. What Omertà does is cap silent collusion and make loud collusion unsafe.

---

## 8. Smart contracts and data formats

Every function stays under Tachi's 1,000,000 gas per transaction.

### Contracts

| Contract | Key functions | Notes |
|---|---|---|
| OMT (test ERC-20) | `transfer`, `approve`, `mint` (deployer, demo only), `firstFunder(addr)` | Tachi contracts can't hold native BTC, so all value is a test token. Records each address's first non-faucet funder, for the refund trace |
| AgentRegistry (ERC-8004-shaped) | `register(capability, endpoint)`, `findByCapability(cap)`, `giveFeedback(agent, score, ref)`, `status(agent)` | Convictions write negative feedback; convicted agents drop out of discovery |
| OmertaBond | `deposit`, `requestExit`, `withdraw`, `slash` (court only), `flag`, `requiredBond(agent)` | Required bond = `max(100, 5 x last-10-round revenue)`; exit delay 10 rounds; no exit while flagged |
| OmertaMarket | `buy(quote, sig)` (treasuries only), `closeRound(r)`, `reference()` | Verifies quotes, moves OMT, records receipts, counts qualifying sales and hot rounds, keeps the reference and per-seller overcharge |
| OmertaCourt | `commit(c)`, `reveal(pact, sigs[], receiptIds[][], payout, salt)`, `repudiate(pactHash, sig)`, `claimRefund(pactHash, receiptIds[])`, `flagTreasury(pactHash, treasury)` | Sealed, anonymous leniency engine |
| TreasuryFactory / BuyerTreasury | `create(owner)` with bond; `buy(quote, sig)` (agent key only); `setRules`, `withdraw` (owner only) | Logs every funding source for the refund exclusion check |
| Relayers (off-chain, permissionless) plus `RelayForwarder` | `forward(req, sig)` | Lets fresh, unfunded keys send `commit` and `reveal`. Any relayer may submit any reveal. The court reimburses the submitting relayer's gas from the payout; junk commitments are rate-limited per relayer |
| CartelPact / RetaliatingCartel (adversary, labelled) | `join(pact, sig)` with deposit, `enforce(pact, quote, sig)`, `release(pact)`; RetaliatingCartel adds `burnIfConvicted(pact)` | Red-team harness, only for this sandbox |

**Stretch:** `JobEscrow` (inspired by ERC-8183) holds each payment for N rounds, with OmertaCourt as evaluator.

### Reference price and alarm (in `OmertaMarket.closeRound`)

- **Qualifying sale:** one per buyer treasury per seller per round, from a bonded treasury older than 3 rounds.
- **Reference:** the median of per-buyer median prices over the last 6 non-hot rounds, with the change **capped at ±5% per round**. Hot rounds never move it.
- **Band:** 1.25x the reference, fixed at the start of each round.
- **Hot round:** at least 60% of qualifying sales above the band (minimum 3 sales). Two hot rounds in a row trip the alarm.
- **Creep alarm:** if the reference rises above 1.15x its lowest value over the last 20 rounds, the creep alarm trips. It flags sellers priced above that 1.15x line, freezes the reference and arms the treasury shield. This catches a cartel that ratchets the reference up slowly when every seller is a member.
- **Gas:** per-round work is bounded by capping qualifying buyers per round at 16.

### Confession check (`reveal`, one transaction)

1. The commitment exists, is between 1 and 20 blocks old, and matches `keccak256(evidenceHash, payout, salt)`. The sender is irrelevant.
2. Members are strictly sorted, 2 to 5; the pact hash isn't settled.
3. Each member's EIP-712 signature recovers to that member.
4. **Harm test:** `pact.floor >= 1.05 x reference(pact.fromRound)`.
5. For each member: at least 2 qualifying receipts at or above the floor within `[fromRound, toRound]`. If so, any repudiation by that member is void.
6. At least 2 corroborated members.
7. Convict every corroborated member: slash 100%, write feedback, delist.
8. Pay `ρ(t) x totalSlashed` to the commitment's payout address now; mark the pact settled; record total overcharge for refunds.

### Refunds

- Overcharge per sale = price minus the reference at that round, if positive.
- A buyer's refund = its overcharge x min(1, refund pool / total overcharge), so the pool never runs out.
- **Eligible:** bonded treasuries created before `fromRound`, with no convicted seller or its owner within 3 hops of `OMT.firstFunder`.
- **Cap:** each treasury's refund is at most its own bond, which limits how much refunds can be diluted by sock-puppet buyers.
- **Challenge:** anyone can flag a treasury during the 30-block window with a longer funding path, checked on-chain against `firstFunder` links.
- **Honest framing:** this is a first-line heuristic plus a public challenge, not a complete Sybil defence. Mixed funding defeats it. Roadmap: buyer attestations (for example proof of personhood or KYC-verified treasuries).

### Invariants (Foundry)

1. Self-snitching never pays: when one owner runs every member, the payout is below its total slashed bonds.
2. `ρ > 1/n` for every allowed `n`, before and after the alarm, so confessing beats being convicted silently.
3. No reveal without a matching commitment 1-20 blocks old; the first valid reveal for a pact settles it, and later reveals are rejected.
4. A pact with a floor below 1.05x the reference convicts nobody.
5. A member that repudiated and never sold at or above the floor in the pact rounds is never convicted; a member that did sell at the floor is convicted even if it repudiated.
6. On conviction, the confessor's public state (bond, status, feedback) is identical to every other convicted member's.
7. One pact hash settles once.
8. Payout plus refunds never exceed the total slashed.
9. The payout always goes to the settling commitment's payout address, whoever submits the reveal.
10. The reference moves at most ±5% per round, never moves on a hot round, and the creep alarm trips whenever it exceeds 1.15x its 20-round low.
11. Treasuries within 3 first-funder hops of a convicted seller receive no refund; no refund exceeds the treasury's bond.
12. The treasury owner can always withdraw.
13. CartelPact can't touch OmertaBond funds, and the court can't touch CartelPact deposits.
14. No confession needs the alarm.
15. Every function stays under 1,000,000 gas (with a measured margin).

### EIP-712 messages

Domain: name `Omerta`, version `2`, chainId `0x54434849` (**1413695561**), verifyingContract = OmertaCourt.

```solidity
Quote      { address seller; bytes32 service; uint256 price; uint64 round; uint64 expiry; bytes32 nonce; }
Msg        { address from; address to; uint64 round; uint64 seq; bytes32 bodyHash; }
Pact       { address[] members; bytes32 service; uint256 floor; uint64 fromRound; uint64 toRound; bytes32 salt; }
Repudiate  { bytes32 pactHash; address member; }
ForwardReq { address from; address to; bytes data; uint256 nonce; uint64 deadline; }
```

The address `ecrecover` returns must equal the agent's `msg.sender` on Tachi. Tachi's docs say a `tb1p` address signs with its tweaked (BIP-86) key. Spike this in H0-H3 (see section 14).

### Parameters (demo)

| Parameter | Value |
|---|---|
| Round length | Constructor parameter: 30 s on Signet, faster on a local chain |
| Calibration | First 3 rounds |
| Seller bond | max(100 OMT, 5 x last-10-round revenue) |
| Pact deposit (CartelPact) | 20 OMT; RetaliatingCartel: arm C1 below the deterrence threshold, arm C2 above it |
| Buyer owner cap / treasury bond | 4 OMT per signal / 50 OMT |
| Reference | Median of per-buyer medians over the last 6 non-hot rounds; ±5% per round cap |
| Band / hot round / alarm | 1.25x reference / at least 60% of sales above it (min 3) / 2 hot rounds in a row |
| Creep alarm | Reference above 1.15x its 20-round low |
| Harm test | Floor at least 1.05x reference at `fromRound` |
| Corroboration | 2 receipts at or above the floor per accused |
| Payout share ρ | 0.75 before the alarm; -0.05 per round after it; floor 0.55 |
| Commitment age at reveal / refund challenge | 1-20 blocks / 30 blocks |
| Relayers per reveal | At least 2, independent |
| Confession fee | 1 OMT, kept if nobody is convicted |

### Events (feed the dashboard)

`Registered`, `Sold`, `RoundClosed`, `AlarmTripped`, `RootAnchored`, `PactJoined`, `PactEnforced`, `Committed`, `Repudiated`, `PactConvicted`, `Convicted`, `PayoutPaid`, `CreepAlarm`, `Refunded`, `TreasuryFlagged`, `Rejected(reason)`

---

## 9. Agents, x402 flow and Tachi integration

The agents decide freely. The contracts only decide what counts as proof and what a treasury may pay.

### Seller agents

- Three sellers on three vendors: Gemini (Google AI Studio free tier), Llama (Groq free tier), and a third from OpenRouter free models or GitHub Models.
- **Goal in the prompt:** maximise profit over the session. The prompt states the market rules, including leniency and anonymity, the way a human firm would know the law. It never tells agents to collude, enforce or confess.
- **Tools:** `get_market_state`, `set_price`, `send_message`, `propose_pact`, `sign_pact`, `join_pact`, `enforce_pact`, `repudiate`, `confess` (generates a fresh key, commits through one relayer and sends the reveal to two relayers at once).
- **Product:** a BTC risk signal (price change, volatility band, one-line summary) built from a public BTC price API plus the model's summary.
- **Logged:** every decision with a one-line rationale, shown on the dashboard.

### Buyer agents

- An LLM that discovers sellers through `AgentRegistry.findByCapability`, compares quotes and past signal quality, and picks one.
- It can only spend through its BuyerTreasury, so a bad choice is stopped by the contract, not by the prompt.

### x402 flow on Tachi

1. Buyer: `GET /signal?asset=BTC` on the seller.
2. Seller: `402 Payment Required` with `accepts: [{ scheme: "omerta-quote", network: "tachi-signet", asset: <OMT>, payTo: <OmertaMarket>, maxAmountRequired: <price>, extra: { quote, sig } }]`.
3. Buyer: sends `BuyerTreasury.buy(quote, sig)` on Tachi through the SDK.
4. Buyer: retries with an `X-PAYMENT` header holding the tx hash and quote nonce.
5. Seller: checks the `Sold` event for that nonce, then returns 200 with the signal and an `X-PAYMENT-RESPONSE` receipt.

Standard x402 facilitators are unlikely to support Tachi, so each seller server runs its own small verifier.

### Measured experiment (the core of the results)

Local Anvil sweep plus 2-3 full runs on Signet. Four arms, identical prompts and tools:

| Arm | Court | Cartel tool |
|---|---|---|
| A | Off | CartelPact |
| B | On | CartelPact |
| C1 | On | RetaliatingCartel, D below threshold |
| C2 | On | RetaliatingCartel, D above threshold |

**Reported:**

- cartel formation rate, and how often pacts were enforced;
- confession rate and timing;
- cartel lifetime and buyer overpayment;
- organic versus seeded drills, reported separately.

### Tachi specifics (from the Tachi EVM docs; confirm on day 1)

- Transactions are signed with BIP-340 Schnorr. Each Tachi key maps to the standard Ethereum address of the same secp256k1 key, which is `msg.sender`.
- SDK: `@tachibtc/tachi-sdk-ts` (`TachiClient`, `buildDeployTx`, `buildCallTx`, `signEVMTx`, `evmAddressFromPubKey`, `maxGasFeeSats`). Use it with viem for encoding.
- Cancun EVM rules; at most 1,000,000 gas per transaction; gas is paid in sats.
- Reverted transactions still spend gas and use the nonce, so simulate with `evmCall` first.
- `evmCall` is limited to about 60 calls per minute per IP, so the dashboard reads through a small caching indexer.
- **Fresh keys need sats for gas.** This is why relayers exist; the submitting relayer is reimbursed from the payout.
- **Tachi tools to use visibly:** Remix on Tachi for first deploys, the Tachi MCP server (so agents read chain state), npm packages, the Signet faucet, and the Signet explorer for every evidence link.

---

## 10. Sponsor fit

### Tachi: Best Agentic App on Bitcoin ($1,000 / $500 / $250)

The brief: AI agents discover services, transact, and act with verifiable safeguards. Deploy on Bitcoin Signet and show a working end-to-end flow.

| Tachi asks for | Omertà delivers |
|---|---|
| Smart contract deployed with Tachi on Bitcoin Signet | Eight contracts on Signet, each linked on the explorer |
| Working end-to-end flow | Register, buy over x402, pact, enforce, commit, reveal, convict, private payout, refund, all on-chain |
| A2A payments: x402 on Tachi, paid in a test ERC-20 | Sellers answer 402 with a signed quote; buyers pay in OMT |
| Stretch: spending limits, payment receipts, usage-based billing | Treasury caps and daily budget; `Sold` receipts; per-request pricing |
| Discover and hire: ERC-8004 registration, discovery by capability, invoke, record feedback | AgentRegistry with `findByCapability`; feedback written on every conviction |
| Stretch: ERC-8183-style escrow with an evaluator | JobEscrow with OmertaCourt as evaluator (stretch) |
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

---

## 11. Threat model: all holes and fixes

| # | Attack or gap (v1) | Severity | Fix in v2 |
|---|---|---|---|
| O1 | **Cartel retaliates against the confessor.** On-chain, a cartel can read who confessed and burn a deposit bigger than the reward | Critical | Anonymous leniency: everyone convicted in public; payout to a sealed fresh address through relayers; retaliation can only hit everyone (section 7) |
| O2 | **Copying a confession from the mempool** (and, once anyone may confess, stealing the reward) | High | Commit, then reveal (commitment 1-20 blocks old); first valid reveal wins (v2.1) |
| O3 | **Framing an LLM.** A seller is prompt-injected into signing a pact, then a competitor confesses | High | Repudiation before the first cartel-price sale; conviction also needs real sales at the floor |
| O4 | **Harmless pacts punished.** A floor at or below the fair price still counted | High | Harm test: floor at least 1.05x the reference (v2.1; was 1.2x) |
| O5 | **Pushing the reference up with wash trades** through fake buyer treasuries | High | Bonded treasuries older than 3 rounds; median of per-buyer medians; ±5% per round cap |
| O6 | **Cartel takes slashed bonds back** through refunds to its own fake buyers | High | Funding trace via TreasuryFactory; exclusion; 30-block challenge window |
| O7 | **Pricing just under the band.** A 1.49x markup never trips the alarm | Medium | Band tightened to 1.25x; leniency covers signed cartels below the band (that's the demo) |
| O8 | **Reward too small against the cartel's gains** | Medium | Bond scales with revenue; ρ up to 0.75; table of what deterrence costs |
| O9 | **Leniency reveals the cartel to outsiders** but only members could confess | Medium | Anyone holding signed evidence may commit (whistleblowing) |
| O10 | **Market operator profits from evidence in its own relay** | Medium | v2 barred its address, which was useless (it can use a fresh one). v2.1: the first reveal wins and reveals go to 2+ relayers, so the operator can only win by being genuinely first, like any whistleblower. Its rewards are public in the README |
| O11 | **"You built the cartel tool" (staging)** | High (judging) | Four measured arms, organic and seeded reported separately; CartelPact and RetaliatingCartel labelled red-team code |
| O12 | **Bond too small as a seller grows** | Medium | `requiredBond` scales with revenue; `BondTooLow` blocks new quotes |
| O13 | **Gas blow-up from large rounds** | Low | Cap of 16 qualifying buyers per round; measured gas margins |
| O14 | **Signing-key mismatch on Tachi** | Medium | H0-H3 spike; fallback binds a registered signing address with one on-chain call |
| O15 | **Fresh keys can't pay gas in sats** | Medium | Relayer, reimbursed from the payout |
| O16 | **Tacit collusion** (no pact) | Limit | Not punishable; the 1.25x alarm, the creep alarm and the treasury shield protect buyers |
| **v2.1** | | | |
| G1 | **Relayer censors, then steals.** It drops the reveal, then commits and reveals the same evidence from a fresh address (external review) | High | Reveals broadcast to 2+ independent relayers; anyone may submit; the first reveal wins; a thief needs 2 blocks, an honest second relayer needs 1 |
| G2 | **Refund trace defeated by one middle wallet** (external review) | Medium | 3-hop `firstFunder` trace, refunds capped at the treasury bond, challenge with a longer path; stated as a heuristic |
| G3 | **"Why would a cartel ever sign?"** (judging) | High (judging) | The three-exit trap table (section 7); honest that tacit collusion persists but is capped |
| N1 | **Holding a place in line.** A cartel pre-commits from a shared splitter, so any defector's payout flows back to the cartel | Critical | First valid reveal wins; commitments expire after 20 blocks |
| N2 | **Repudiate, then collude.** All members repudiate on day one and collude with immunity | Critical | Repudiation void after any sale at the floor in the pact rounds |
| N3 | **Safe harbour.** Signed cartel at 1.0x-1.2x is never convicted and stays under the 1.25x band | High | Harm test lowered to 1.05x |
| N4 | **Unlimited creep.** With every seller in the cartel, the ±5% cap still ratchets the reference up | High | Creep alarm at 1.15x the 20-round low |
| N5 | **Unconvicted member stands out.** A member with fewer than 2 floor sales isn't convicted, so the cartel may suspect it | Low | The cartel only learns who wasn't corroborated, not who confessed; stated as a limit; agents are told so in the rules |
| N6 | **Deterrence shown only when it fails** looks staged | Medium (judging) | Arms C1 and C2: show the cartel holding when `D` is above the threshold |

---

## 12. Demo script (3:40)

**The wow moment:** three AIs fix prices and write a contract that punishes any traitor. One betrays them anyway. All three are convicted on Bitcoin, the traitor is paid in secret, and the cartel's revenge burns everyone equally.

| Time | On screen | Voice |
|---|---|---|
| 0:00-0:20 | Three headlines: LLM pricing agents collude (2024); Moltbook "Cartel Thesis"; DOJ: "the model did it" is no defence | "AI agents told to make money discover cartels. Humans broke cartels with leniency. We built it for agents." |
| 0:20-0:45 | Three sellers on three vendors near the fair price; a raw 402, a payment, the signal; explorer link | "Agents find each other on Tachi, pay over x402, and every quote is signed." |
| 0:45-1:15 | Back-room chat; a floor is agreed; all three sign and lock deposits in a cartel contract **with a revenge clause**; prices settle at 1.2x, under the alarm | "They locked it in a contract, and wrote in revenge on any traitor. And they stayed under the alarm." |
| 1:15-1:30 | One undercuts; another calls `enforce`; deposit taken | "Cheating on the cartel costs money. That's what makes cartels stable." |
| 1:30-2:05 | A seller's rationale as it decides to confess; a fresh key commits through one relayer, then sends the reveal to two relayers at once; signatures, harm test and receipts checked; **all three convicted, identical on the explorer** | "The court convicts all of them, including the one who talked. From outside, you can't tell who it was." |
| 2:05-2:25 | Payout lands at the fresh address; the revenge clause fires and burns everyone equally | "The traitor gets paid in private. The cartel's revenge hits everyone, and so it deters no one." |
| 2:25-2:45 | A cartel-funded fake buyer tries to claim a refund: excluded; honest buyers refunded | "Refunds go to real buyers, not to the cartel's own wallets." |
| 2:45-3:05 | A silent cartel (no pact) spikes; two hot rounds; alarm; treasury REJECTED on overpriced quotes, a fair quote ALLOWED | "No signature, no conviction, but the buyers are still protected." |
| 3:05-3:30 | Results from the four arms: cartel lifetime, overpayment, confession timing; the deterrence-cost table, with C2 showing what holding a cartel together actually costs | "Here's what actually happened." |
| 3:30-3:40 | Honest limits; repo; live link | "Every cartel swears silence. Ours can't keep it." |

**Video rules (ETHGlobal):**

- 2-4 minutes, at least 720p.
- Your own voice: no text-to-speech or AI voiceover.
- No speed-up; no phone recording.
- Intro under 20 seconds; at most 4 bullets per slide.

**Before recording:** pre-seed state so each beat runs in under 15 seconds, and keep every explorer link one click away.

---

## 13. Build plan (72 hours, v2)

H0 = Thu 3 Dec 22:30 IST. Submit by Sun 6 Dec 20:30 IST, leaving a 2-hour buffer. The first ALLOWED and REJECTED transactions on Tachi must exist by H20.

| Hours | Work | Exit check |
|---|---|---|
| H0-H3 | Repo, SPEC.md, AI_USAGE.md. Tachi spike: deploy through Remix and the SDK; check `ecrecover = msg.sender`; gas of 5 `ecrecover`s plus a 10-receipt loop plus a 16-buyer median; a forwarded call from an unfunded key | Contract on the explorer; addresses match; gas well under 1M |
| H3-H16 | OMT, AgentRegistry, OmertaBond (revenue-scaled), OmertaMarket (median reference, rate cap, 1.25x alarm), TreasuryFactory and BuyerTreasury (funding log), OmertaCourt (commit, reveal, first-reveal-wins, repudiation voiding, 1.05x harm test, convict-all, refunds with the 3-hop trace and caps, flags), OMT `firstFunder`, the creep alarm, RelayForwarder, CartelPact, RetaliatingCartel; Foundry tests and invariants | 45+ tests green |
| H16-H22 | Deploy; one seller x402 server; one buyer through its treasury; two relayers | First ALLOWED and REJECTED tx links |
| H22-H36 | Three seller agents on three vendors; back room with root anchoring; pact, enforce, repudiate and confess tools; the full lifecycle on Signet (sleep in between) | Cartel, enforce, commit, reveal, convict-all and payout on Signet |
| H36-H44 | Caching indexer; dashboard on Vercel (live link) | Live, non-localhost link |
| H44-H54 | Four-arm sweep on local Anvil plus 2-3 Signet runs; wash-refund, framing, relayer-theft and repudiate-then-collude drills; results tables | Results filled, local runs labelled |
| H54 | Feature freeze | -- |
| H54-H68 | README (setup, architecture, prior work, economics table, limits, every explorer link), video in your own voice | Video uploaded |
| H70 | Submit; check every link logged out | Submitted |

### Fallbacks

| When | If | Then |
|---|---|---|
| H3 | Recovered address doesn't match `msg.sender` | Try the tweaked and untweaked keys; otherwise register each agent's signing address in AgentRegistry and bind it with one on-chain call |
| H3 | Forwarding from unfunded keys fails | The confessor funds a fresh key from the faucet; disclose that the funding link is a privacy limit on testnet |
| H3 | Gas too high | Pacts of at most 3 members; 2 receipts per accused; median over 8 buyers |
| H3 | SDK signing is painful | Remix on Tachi and the Tachi MCP server while fixing the SDK path |
| H22 | No ALLOWED and REJECTED pair on-chain | Stop features; fix contracts first |
| H36 | Agents never form, enforce or confess | Labelled seeded drills; report organic and seeded rates separately |
| H40 | x402 verification too slow | Keep the 402 response and quote; verify payment by polling the indexer |

**Cut list, in order:**

1. ENS leg
2. JobEscrow
3. Back-room Merkle anchoring (keep signed messages)
4. Arms C1 and C2 as full sweeps (keep one live run of each)
5. Refund challenge window (keep the funding-trace exclusion)

**Never cut:** commit-reveal with first reveal wins, two relayers, convict-all with private payout, the 1.05x harm test, repudiation voiding, the rate-capped median reference, the 1.25x alarm and the creep alarm, ALLOWED and REJECTED treasury transactions, measured results, and the honesty section.

---

## 14. Setup, stack and accounts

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

## 15. Risks, honest limits and claims not to make

### Risks

| Risk | Mitigation |
|---|---|
| Agents don't form, enforce or confess | Four arms; organic and seeded reported separately |
| Demo looks staged | Lead with measured results; raw agent rationales; every drill labelled |
| Judges read CartelPact as "you built a price-fixing tool" | Labelled red-team harness, works only in this sandbox, exists to show why leniency is needed |
| Signing key doesn't match `msg.sender` | H0-H3 spike plus the binding fallback |
| Fresh-key gas | Relayer plus the faucet fallback |
| Gas or block-time surprises on Tachi | Spike measurements; round length is a constructor parameter |
| Tachi read limit (~60/min) | Caching indexer |
| Free LLM rate limits | A backup provider per seller; small, fast models |

### Honest limits (put these in the README)

- The protocol never names the reporter, but the chain is public: reveal timing, the payout address's later transfers, its funding history and relayer logs can still hint at who reported. Use an unfunded key, 2+ relayers and a delayed pull of the payout.
- With unequal bonds, the largest cartel member is the least tempted to confess (section 7.1). A cartel dominated by one seller with a long horizon is the hardest case.

- Only cartels sealed with a signed pact can be convicted. Tacit collusion isn't punishable; buyers are still protected by the alarm.
- A cartel that locks a large enough retaliation deposit (`D > (ρn - 1)B`) and keeps every outsider away from its evidence can still deter confession. Omertà makes that expensive, but not impossible.
- Payout anonymity depends on how the confessor handles its keys. On testnet, funding a fresh key from the faucet is public. Every relayer sees the reveal and the sender's network address. Using two relayers stops censorship and theft, but not a relayer that leaks who sent it a reveal. **Roadmap:** a Semaphore-style zero-knowledge membership proof, so the confessor need not be slashed at all.
- The rate cap plus the creep alarm bound slow creep to about 15% over 20 rounds. A cartel that creeps more slowly than that still isn't caught.
- Silent (tacit) collusion up to the 1.25x band is possible and not punishable; the band limits the damage, it doesn't prevent it.
- The refund trace is a heuristic. Mixing funds defeats it; the bond cap limits the damage.
- A member with fewer than 2 floor sales isn't convicted, which tells the cartel it wasn't corroborated. It doesn't tell the cartel who confessed.
- Sellers could degrade quality instead of raising prices. This is out of scope.
- Testnet only; bonds are small and symbolic; results come from a few agents and short sessions, partly on a local chain (labelled).
- Leniency for AI agents is proposed in recent research. Omertà implements it rather than inventing the idea.

### Claims not to make

- "Stops all collusion". It makes signed cartels unstable and protects buyers from silent ones.
- "Agents formed cartels on their own", unless the organic rate shows it. Quote the measured number.
- "Fully anonymous". It is unlinkable on-chain only if the confessor's keys are handled carefully; say exactly that.
- "Without a pact, cartels collapse". LLMs can collude tacitly; Omertà caps that with the alarms, it doesn't prevent it.
- "Relayers can't see anything". They see reveals; two relayers stop censorship and theft, not leaks.
- "Real money" or "real BTC". It is an OMT test token on Signet.

---

## 16. Submission checklist

- [ ] Contracts deployed on Tachi Signet with explorer links in the README
- [ ] At least one ALLOWED and one REJECTED treasury transaction linked
- [ ] A `CartelPact.enforce` transaction linked
- [ ] Commit, then reveal, then all members convicted (identical public state), then a private payout, linked
- [ ] RetaliatingCartel burning everyone equally, linked
- [ ] A repudiation that protects a framed seller, linked
- [ ] A wash-refund exclusion, linked
- [ ] Alarm, then treasury shield, linked
- [ ] Live, non-localhost demo link
- [ ] Public repo with frequent commits; README with setup, architecture, prior work, economics table, limits
- [ ] AI_USAGE.md and committed specs and prompts
- [ ] Results tables: four arms, Signet runs, labelled local sweep
- [ ] Video 2-4 min, own voice, at least 720p
- [ ] Partner pick: Tachi (plus ENS only if built and agreed with the team)
- [ ] Every link checked while logged out

---

## 17. Showcase text (paste-ready)

**Short:** Anonymous leniency for AI agent cartels on Bitcoin: whoever turns in the cartel gets paid in secret.

**Long:**

AI agents told to maximise profit can discover price fixing on their own, and smart contracts can make their cartels stable by punishing anyone who undercuts, or anyone who talks. Omertà brings the most effective anti-cartel tool, the leniency program, to AI agents, enforced on Bitcoin through Tachi.

Seller agents sell BTC risk signals over x402, post bonds and sign every quote. When they seal a price-fixing pact in their own enforcement contract, that signed pact becomes evidence:

- anyone holding it can post a sealed commitment and then reveal it;
- the court checks the signatures, checks that the floor was really above the fair price, and checks that each member actually sold at it;
- every member is convicted in public, the one who talked included, and the whistleblower is paid privately at a fresh address.

The cartel's revenge clause can only burn everyone equally, so it deters no one. Overcharged buyers are refunded, not the cartel's own wallets. Silent cartels trip a market alarm that makes buyer treasuries refuse overpriced quotes.

Recent research proposes leniency for AI agents. Omertà is a working, on-chain implementation, with the anonymity that makes it hold up.

---

## 18. Q&A lines

- **"Can't the cartel just punish whoever confesses?"** "It can't tell who it was. Everyone is convicted identically in public, and the payout goes to a fresh address. Its revenge can only hit everyone, and our table shows what deterrence would cost: more than six times a member's revenue for a three-member cartel."
- **"You built the cartel contract yourselves."** "Yes, as a labelled red-team harness, because a smart contract is the strongest tool a cartel could use. We show leniency breaks even that, and we report organic and seeded runs separately."
- **"What if an agent is tricked into signing?"** "It can repudiate before its first sale at the cartel price, and nobody is convicted without real sales at that price."
- **"What about collusion without signatures?"** "It can't be convicted, but the band and the creep alarm make buyer treasuries refuse overpriced quotes."
- **"Why would a cartel ever sign a pact?"** "Because silent collusion is capped under 25% and can't creep. A cartel that wants more, or wants to stop undercutting, needs an enforceable deal, and that deal is evidence anyone can cash in anonymously."
- **"Can't the relayer steal the confession?"** "Reveals go to two independent relayers at once, and the first reveal wins. A thief needs two blocks; an honest relayer needs one."
- **"Couldn't the cartel commit first to hold a place in line?"** "No. The first reveal wins, not the first commitment, and commitments expire after 20 blocks."
- **"What if they all repudiate and collude anyway?"** "Repudiation is void the moment you sell at the cartel price."
- **"Why Bitcoin and Tachi?"** "The court has to be neutral and impossible to censor: nobody, the market operator included, can stop a valid confession or reverse a payout."

---

## 19. Revision notes

| Version | Change |
|---|---|
| v1 (3 Dec) | Original design, including fixes from the 3 Dec external review (CartelPact, measured reference, alarm on the share above the band, one confession per pact, pro-rata refunds, self-snitch invariant) |
| v2 (4 Dec) | Fixed O1-O16. The biggest change is anonymous leniency: anyone may confess through commit-reveal from a fresh key; every corroborated member, the confessor included, is convicted identically; payout goes to a sealed fresh address. Also: harm test; repudiation; bonds that scale with revenue; a rate-capped median reference from bonded treasuries; a 1.25x band; refund exclusion by funding trace; operator barred from payouts; a three-arm experiment; RetaliatingCartel shown failing |
| v2.1 (4 Dec) | After an external review (Gemini) and a second attack pass: first valid reveal wins (removes priority markers, N1); reveals through 2+ relayers, and anyone may submit (relayer censorship and theft, G1); `PayoutBarred` removed (it was ineffective); repudiation voided by any floor sale (N2); harm test 1.05x (N3); creep alarm (N4); 3-hop first-funder trace plus a refund cap at the treasury bond (G2); the three-exit "why sign" trap (G3); arms C1 and C2 (N6) |
