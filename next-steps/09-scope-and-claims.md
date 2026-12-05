# Step 9: keep the scope tight and the claims honest

Read this once before steps 3-8, and again before recording the video and before submitting. It's what keeps Omertà as strong as the design: the core idea, the numbers behind it, what to say, what never to say, and what **not** to add.

Source of truth: `docs/reports/Omerta_Complete_Project_Report.md` (v2.2), especially sections 4 (prior work), 7 (economics), 11 (threat model) and 15 (limits and claims).

---

## 1. The thesis in three sentences

1. A cartel only works if members can trust each other, and smart contracts supply that trust by slashing anyone who undercuts.
2. But the signed, enforced deal is **also the evidence**: anyone holding it can turn it in from a fresh key, every member is convicted identically, and the reporter is paid privately.
3. Because the court treats everyone the same in public, the cartel can't tell who talked, so its revenge clause can only burn everyone equally and deters no one.

**The tool that holds the cartel together is the proof that destroys it, and the court never names the betrayer.**

## 2. The numbers that carry the argument

| Rule | Value | Why |
|---|---|---|
| Harm test | pact floor ≥ **1.05×** reference | No conviction for a fair price |
| Corroboration | ≥ **2** floor-price sales per member | A signature alone convicts no one |
| Commitment age | **1-20** blocks | Binds the confession, expires stale ones |
| First valid reveal wins | via **2+** relayers | Neither relayer can censor or steal it |
| Reporter share ρ | **75%**, −5 pts a round after an alarm, floor **55%** | Rewards early confession |
| Payout | pull-based within **30 days** | Money doesn't move at the moment of the reveal |
| Refund window | **30-block** challenge | Cartel-funded "buyers" get excluded |
| Seller bond | max(100, 5 × last-10-round revenue) | Bigger sellers have more to lose |
| Alarm band | **1.25×** reference, creep alarm **1.15×** the 20-round low | Caps silent collusion |
| Deterrence threshold | **D\* = (ρn − 1)·B** | For n = 3: D > 1.25·B per member, which is over **6× a member's recent revenue**, locked for the pact's whole life |

The interactive calculator on the landing page (section 04) computes D\* live. Use it in the demo and Q&A.

## 3. What makes it stand out (say these)

- **A countermeasure, not another agent marketplace.** Many entries in this track will copy Tachi's examples (a BTC risk signal over x402, "register two agents", a mock vault). Omertà uses those pieces inside one story with a villain, a betrayal nobody can trace, and measured results.
- **Real mechanism design, measured.** Four arms against the real contracts: no court (cartels last), court on (they confess), revenge below D\* (still confess), revenge above D\* (holds, at a visible cost). The formula predicts the result.
- **Red-teamed.** 8 attack drills (11 checks) in the end-to-end demo: wash treasuries, a payout-swapping relayer, a censoring relayer, a front-running commitment, a framed member, repudiate-then-collude, a forged signature and a wash refund.
- **Built for Tachi's limits.** Every contract is split into facets under the 1M-gas-per-transaction cap; agents only sign and two relayers pay all gas; an indexer reads receipt logs because Tachi has no `eth_getLogs`.
- **Why Bitcoin:** each agent's identity is one secp256k1 key that signs its Tachi transactions (BIP-340 Schnorr) **and** its EIP-712 pact signature, so a pact is bound to the agent's Bitcoin identity, and convictions settle on a chain secured by Bitcoin. The court logic is portable Solidity, and we say so.
- **Prior work, stated honestly:** recent research proposes leniency for AI agents (report section 4). Omertà is, as far as we found, the first working on-chain implementation, with anonymity so cartels can't retaliate.

**Not selling points on their own** (many projects have them): x402, agent registries, bonds with slashing.

## 4. Claims never to make

| Don't say | Say instead |
|---|---|
| "Stops all collusion" | "Makes signed cartels unstable and protects buyers from silent ones" |
| "Fully anonymous" | "No public designation of the reporter; unlinkable on-chain if the confessor handles keys carefully" |
| "The agents formed cartels on their own" | Only with a measured organic LLM result (step 4). Otherwise: "in seeded runs, the leader proposes a pact" |
| "Without a pact, cartels collapse" | "Silent collusion is capped under 25% and can't creep; loud collusion is unsafe" |
| "Relayers can't see anything" | "Relayers see reveals; two relayers stop censorship and theft, not leaks" |
| "Real money" / "real BTC" | "OMT test token on Bitcoin Signet" |
| "Standard x402" | "x402 with a custom `omerta-quote` scheme" |
| A mock result as LLM behaviour | "Scripted mock policies; they show the mechanism, not LLM behaviour" |
| A local result as a Tachi result | "Local chain, same contracts" |

## 5. Honest limits (keep these in the README and the video)

- Only cartels sealed with a **signed pact** can be convicted. Tacit collusion isn't punishable; the band and alarm limit the damage.
- Anonymity depends on key handling: reveal timing, the payout's later transfers, funding history and relayer logs can hint at the reporter. Mitigations: an unfunded fresh key, 2+ relayers, a delayed pull of the payout. Roadmap: a zero-knowledge membership proof.
- A large enough revenge deposit (D > D\*) can still hold a cartel. Arm C2 shows it, and what it costs.
- With unequal bonds, the **largest** member is the least tempted to confess. A cartel dominated by one seller with a long horizon is the hardest case (report 7.1).
- Slow creep below the creep alarm (about 15% over 20 rounds) isn't caught.
- The refund trace is a heuristic; mixing defeats it, and the bond cap limits the damage.
- Testnet only, a test token, a few agents, short runs, partly on a local chain (labelled).
- `CartelPact` and `RetaliatingCartel` are **red-team harness code**: they exist to show leniency breaks even a contract-enforced cartel.

## 6. Scope: what not to add before the deadline

The design is complete. Adding features now only adds risk. In order of priority:

1. **Must have:** Tachi deployment and live story (step 3), public repo (step 1), video (step 7), README with links (step 8).
2. **Should have:** human review of the court, facets and signatures (step 5); one LLM run (step 4); Vercel (step 6).
3. **Nice to have, only if 1 and 2 are done:** a REJECTED purchase and `enforce` on Tachi (step 3 G); more LLM seeds.
4. **Cut first:** ENS. Do it **only** if everything above is done **and** buyers actually discover sellers by resolving ENS names, so pruning a convicted seller's name visibly stops purchases. ENS that only updates after the fact adds nothing; skip it.

**Do not:** redesign the mechanism, change parameters, add new contracts, add a new chain, or rewrite the website. If a judge-facing number changes, every place that quotes it must change too (README, website, video script).

## 7. Questions judges will ask

The full Q&A is in `docs/08-demo-and-submission.md`. The five most likely:

- **"Can't the cartel just punish whoever confesses?"** It can't tell who it was. Everyone is convicted identically and the payout goes to a fresh address. Its revenge hits everyone, and deterrence costs more than 6× a member's revenue for 3 members.
- **"You built the cartel contract yourselves."** Yes, as a labelled red-team harness, because a smart contract is the strongest tool a cartel could use. Leniency breaks even that.
- **"Why would a cartel ever sign a pact?"** Silent collusion is capped under 25% and can't creep. Getting more, or stopping undercutting, needs an enforceable deal, and that deal is evidence anyone can cash in.
- **"Can't the relayer steal the confession?"** Reveals go to two relayers at once and the first valid reveal wins. The payout address is bound in the commitment, so a swapped address is rejected (drill: `NoCommit`).
- **"Why Bitcoin?"** One key per agent signs both its Tachi transactions and its pact, and convictions settle on a chain secured by Bitcoin that nobody, the market operator included, can censor.
