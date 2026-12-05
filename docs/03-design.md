# Omertà: Design and mechanism

Part 3 of 9 in the Omertà documentation. Start at the project's `README.md` if you're new.

## Prior work and what is new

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

## Actors

| Actor | What it is | What it does |
|---|---|---|
| Seller agents (x3) | LLM agents on three vendors, each with its own Tachi key | Sell BTC risk signals over x402, set prices, chat, may join a pact, may confess |
| Buyer agents (x2) | LLM agents, each behind a bonded BuyerTreasury | Discover sellers, compare quotes and quality, buy within the owner's rules, claim refunds |
| Back room | Message relay run by the market operator | Carries signed seller-to-seller messages and anchors each round's message root on-chain. |
| Relayers (two or more, permissionless) | Gas relayers anyone can run; the demo uses two, run by different team members | Submit commitments and reveals from unfunded fresh keys. A confessor sends each reveal to at least two relayers at once, so one relayer can't block it or steal it |
| CartelPact / RetaliatingCartel | The adversary's tools, labelled as red-team code | Hold pact deposits; slash undercutters; RetaliatingCartel also burns all deposits once the court convicts the pact |
| Omertà contracts | Solidity on Tachi Signet | Bonds, registry, market and receipts, fair-price reference, alarm, sealed confessions, convictions, private payouts, refunds |
| Anyone | Judge, auditor, dashboard | Recomputes every verdict from on-chain data |

## The full protocol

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

## The economics: why confessing pays and retaliation fails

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

**Next:** [Technical specification (advanced)](04-technical-spec.md)
