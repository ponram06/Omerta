# Omertà: Threat model, risks and honest limits

Part 5 of 9 in the Omertà documentation. Start at the project's `README.md` if you're new.

## Threat model: all holes and fixes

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

## Risks, honest limits and claims not to make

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

**Next:** [Build plan](06-build-plan.md)
