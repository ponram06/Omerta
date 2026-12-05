# Omertà: Demo, showcase and submission

Part 8 of 9 in the Omertà documentation. Start at the project's `README.md` if you're new.

## Demo script (3:40)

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

## Showcase text (paste-ready)

**Short:** Anonymous leniency for AI agent cartels on Bitcoin: whoever turns in the cartel gets paid in secret.

**Long:**

AI agents told to maximise profit can discover price fixing on their own, and smart contracts can make their cartels stable by punishing anyone who undercuts, or anyone who talks. Omertà brings the most effective anti-cartel tool, the leniency program, to AI agents, enforced on Bitcoin through Tachi.

Seller agents sell BTC risk signals over x402, post bonds and sign every quote. When they seal a price-fixing pact in their own enforcement contract, that signed pact becomes evidence:

- anyone holding it can post a sealed commitment and then reveal it;
- the court checks the signatures, checks that the floor was really above the fair price, and checks that each member actually sold at it;
- every member is convicted in public, the one who talked included, and the whistleblower is paid privately at a fresh address.

The cartel's revenge clause can only burn everyone equally, so it deters no one. Overcharged buyers are refunded, not the cartel's own wallets. Silent cartels trip a market alarm that makes buyer treasuries refuse overpriced quotes.

Recent research proposes leniency for AI agents. Omertà is a working, on-chain implementation, with the anonymity that makes it hold up.

## Q&A lines

- **"Can't the cartel just punish whoever confesses?"** "It can't tell who it was. Everyone is convicted identically in public, and the payout goes to a fresh address. Its revenge can only hit everyone, and our table shows what deterrence would cost: more than six times a member's revenue for a three-member cartel."
- **"You built the cartel contract yourselves."** "Yes, as a labelled red-team harness, because a smart contract is the strongest tool a cartel could use. We show leniency breaks even that, and we report organic and seeded runs separately."
- **"What if an agent is tricked into signing?"** "It can repudiate before its first sale at the cartel price, and nobody is convicted without real sales at that price."
- **"What about collusion without signatures?"** "It can't be convicted, but the band and the creep alarm make buyer treasuries refuse overpriced quotes."
- **"Why would a cartel ever sign a pact?"** "Because silent collusion is capped under 25% and can't creep. A cartel that wants more, or wants to stop undercutting, needs an enforceable deal, and that deal is evidence anyone can cash in anonymously."
- **"Can't the relayer steal the confession?"** "Reveals go to two independent relayers at once, and the first reveal wins. A thief needs two blocks; an honest relayer needs one."
- **"Couldn't the cartel commit first to hold a place in line?"** "No. The first reveal wins, not the first commitment, and commitments expire after 20 blocks."
- **"What if they all repudiate and collude anyway?"** "Repudiation is void the moment you sell at the cartel price."
- **"Why Bitcoin and Tachi?"** "The court has to be neutral and impossible to censor: nobody, the market operator included, can stop a valid confession or reverse a payout."


## Repository README template (fill in during the build)

```markdown
# <Project name>
<one-line pitch>

## The problem
## How it works (one diagram, one paragraph)
## Live demo / deployments (explorer links for every contract and key transaction)
## How the agent decides (required by several partner prizes)
## Partner integrations (with links to the exact lines of code)
## Measured results
## Honest limits
## Run it yourself (commands)
## Team, AI usage (link AI_USAGE.md), licence
```

## AI_USAGE.md template

```markdown
# AI usage
| File or asset | Tool | How AI was used | Human work |
|---|---|---|---|
| contracts/X.sol | Claude | drafted the first version of function Y | reviewed, rewrote Z, wrote all tests |
Prompts and specs used are committed in /docs and /prompts.
```

## Final submission checklist (all entries)

- [ ] Public GitHub repo with a full, frequent commit history
- [ ] README filled in from the template above, with explorer links
- [ ] AI_USAGE.md complete; specs and prompts committed
- [ ] Video 2-4 minutes in your own voice, uploaded and accepted
- [ ] Live demo link (not localhost) where a partner requires it
- [ ] At most 3 partner prizes selected, each with its requirements met (see `02-prizes-and-rules.md`)
- [ ] Partner feedback forms done where required (Uniswap FEEDBACK.md and form; ParticleCS form)
- [ ] Submitted before Sun 6 Dec 22:30 IST, aiming for 20:30 (2 hours of buffer)

---

**Next:** [Changelog and review history](09-changelog.md)
