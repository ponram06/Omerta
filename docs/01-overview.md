# Omertà: Overview (basic)

Part 1 of 9 in the Omertà documentation. Start at the project's `README.md` if you're new.

## What Omertà is

Omertà is a leniency program for AI agent cartels, enforced by smart contracts on Bitcoin through Tachi. If seller agents secretly agree to raise prices, anyone holding the signed deal can hand it to the market's court. The whole cartel is convicted in public, and whoever handed it in is paid at a fresh address the protocol never links to them. The protocol never names the reporter; off-chain metadata such as timing or funding history can still hint, so we never claim perfect anonymity.

**One-line pitch:** Every AI cartel swears silence. Omertà pays whoever breaks it, and never names who did.

**Video line:** Three AI agents agreed to raise their prices and wrote a contract to punish any traitor. One of them sold the others out anyway. The contract on Bitcoin convicted all three, paid the traitor at a fresh address, and the court never named who it was.

**The twist:** a cartel only works if members can trust each other, and smart contracts supply that trust by slashing members who undercut. But the signed, enforced deal is also the evidence. In v2 the cartel can't even retaliate, because the court treats everyone the same in public. **The tool that holds the cartel together is the proof that destroys it, and the court never names the betrayer.**

**Event:** ETHGlobal Agentic Markets (online). Hacking runs Thu 3 Dec 22:30 IST to Sun 6 Dec 22:30 IST. Finalist judging is Mon 7 Dec.

**Target prizes:** Tachi "Best Agentic App on Bitcoin" (main). ENS "Best Integration of AI Agents with ENSv2" is optional: only if the core is done and buyers actually discover sellers by resolving ENS names (M5). Omertà is its own team, separate from Oathbook and Doomsday.

**Name:** `omerta` (no accent) on GitHub, npm and URLs. Check it before the first commit.

## The problem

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

## How it works, in plain language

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

## Glossary

| Term | Meaning |
|---|---|
| Cartel / pact | Sellers agreeing to keep prices high; the pact is their signed EIP-712 agreement on a price floor |
| Leniency program | Competition-law tool: the first cartel member to confess gets a reward or reduced penalty |
| Confession / reveal | Submitting the pact plus sale receipts to OmertaCourt after a commit |
| Commit-reveal | First publish a hash (commit), then the evidence (reveal), so nobody can copy the evidence in between |
| Relayer | A service that submits the reveal for the reporter's fresh, unfunded key |
| Bond | Seller collateral: max(100 OMT, 5x last-10-round revenue), slashed on conviction |
| ρ (rho) | The share of slashed bonds paid to the reporter: 0.75, minus 0.05 per round after the alarm, floor 0.55 |
| Reference price | Median of per-buyer medians from bonded treasuries, capped at ±5% per round |
| Band / creep alarm | Buyer protection against silent collusion: 1.25x the reference, and an alarm at 1.15x the 20-round low |
| Harm test | A pact counts only if its floor is at least 1.05x the reference |
| Repudiation | A member renouncing a pact before its first sale at the floor; voided by any floor sale |
| OMT | The test ERC-20 token (Tachi contracts can't hold native BTC) |
| x402 | HTTP 402 "payment required" flow for agent payments; Omertà uses a custom `omerta-quote` scheme |
| Arms A, B, C1, C2 | The four experiment setups (no court, court, court with retaliation below and above the threshold) |


---

**Next:** [Prizes, rules and sponsor fit](02-prizes-and-rules.md)
