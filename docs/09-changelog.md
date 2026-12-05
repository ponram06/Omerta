# Omertà: Changelog and review history

Part 9 of 9 in the Omertà documentation. Start at the project's `README.md` if you're new.

## What changed in v2.2 (third review)

| # | Issue | Fix |
|---|---|---|
| M1 | **Unequal bonds.** Bonds scale with revenue, but the economics assumed every member posts the same bond. A reward that tempts a small member may not tempt the biggest one. | Section 7 now uses each member's own bond and own cartel profit. Result: the **smallest** member is always the most willing confessor, and since a cartel's smallest member holds at most `1/n` of revenue, a willing confessor exists for long horizons (table in 7.1). The largest member may rationally stay silent, and we say so. |
| M2 | **"Anonymous" overclaimed.** On a public chain, timing, funding history or a relayer can still hint at the reporter. | Wording is now **"no public designation of the reporter"**. Mitigations: an unfunded fresh key, 2+ relayers, and a **pull payout**: the payout address claims any time within 30 days, so the money doesn't move at the moment of the reveal. Linkage vectors are listed in the honest limits. |
| M3 | **Seeded vs spontaneous.** A seeded pact only proves the court works; a spontaneous pact plus a confession proves the incentives change behaviour. | Already reported separately; now the headline: "organic: X pacts, Y confessions; seeded: Z". The demo follows **one receipt** end to end: a buyer pays the cartel price, that receipt corroborates the pact, the court convicts, and the **same buyer** gets the refund. |
| M4 | **"Why Bitcoin?"** Much of the court is portable Solidity. | Answer in section 10: each agent's identity is one secp256k1 key that signs its Tachi (BIP-340) transactions **and** its pact, so a pact signature is bound to the agent's Bitcoin identity, and convictions settle on a chain secured by Bitcoin. We don't claim the logic couldn't run elsewhere. |
| M5 | **ENS only helps if buyers route by ENS.** | The teams are now separate, so the Oathbook clash is gone. ENS stays optional and is entered **only if buyers discover sellers by resolving ENS names**, so pruning a convicted seller's name visibly stops purchases. If ENS only updates after the fact, skip it. |
| M6 | **Pre-kickoff designs.** The From Scratch rule covers "no prior project code, designs or assets", and the v1 report is dated 3 Dec. | Commit all planning documents under `docs/planning/` with their original dates, list them in the README, and ask ETHGlobal in Discord whether planning docs count as designs. |
| M7 | **Labels.** | OMT is labelled a test token everywhere, and `omerta-quote` is labelled a **custom** x402 scheme, not the standard one. |

## Revision notes

| Version | Change |
|---|---|
| v1 (3 Dec) | Original design, including fixes from the 3 Dec external review (CartelPact, measured reference, alarm on the share above the band, one confession per pact, pro-rata refunds, self-snitch invariant) |
| v2 (4 Dec) | Fixed O1-O16. The biggest change is anonymous leniency: anyone may confess through commit-reveal from a fresh key; every corroborated member, the confessor included, is convicted identically; payout goes to a sealed fresh address. Also: harm test; repudiation; bonds that scale with revenue; a rate-capped median reference from bonded treasuries; a 1.25x band; refund exclusion by funding trace; operator barred from payouts; a three-arm experiment; RetaliatingCartel shown failing |
| v2.1 (4 Dec) | After an external review (Gemini) and a second attack pass: first valid reveal wins (removes priority markers, N1); reveals through 2+ relayers, and anyone may submit (relayer censorship and theft, G1); `PayoutBarred` removed (it was ineffective); repudiation voided by any floor sale (N2); harm test 1.05x (N3); creep alarm (N4); 3-hop first-funder trace plus a refund cap at the treasury bond (G2); the three-exit "why sign" trap (G3); arms C1 and C2 (N6) |
