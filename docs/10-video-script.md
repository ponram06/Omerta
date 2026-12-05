# Omertà: video script (about 3:40)

Part 10 of the Omertà documentation. This is the recording script for what the build actually does today. It follows the plan in [08-demo-and-submission.md](08-demo-and-submission.md), adjusted to the real demo output.

**ETHGlobal video rules:** 2 to 4 minutes, at least 720p, your own voice (no text-to-speech or AI voiceover), no speed-up, no phone recording, intro under 20 seconds, at most 4 bullets per slide.

## Before recording

The website was rebuilt after this script was written. For which page to show at each beat, see [next-steps/07-record-the-video.md](../next-steps/07-record-the-video.md).


1. Run `pnpm demo -- --keep` in one terminal (on Tachi: `pnpm tachi:demo`, started well in advance because rounds are slow). Leave it running so the indexer stays live.
2. Run `pnpm dashboard` in a second terminal and open http://localhost:3000.
3. Have these open in tabs: the demo terminal output, the dashboard, `data/experiments/results.md`, and (if deployed) the Tachi explorer page of the market and court contracts.
4. Regenerate the experiment numbers (`pnpm experiment`) and use your own numbers, not the ones below, if they differ.
5. If you show the opening headlines, check each source yourself and show it on screen. Don't quote anything you haven't read.

If the video is recorded from the local chain, say so on screen ("local chain, same contracts"). If any part ran on Tachi Signet, show the explorer link for it.

## Script

| Time | On screen | Voice (say it in your own words) |
|---|---|---|
| 0:00-0:15 | Title card: "Omertà: anonymous leniency for AI agent cartels" | "AI agents told to make money can learn to fix prices. Human cartels were broken by leniency programs: the first to confess goes free. We built one for AI agents, on Bitcoin." |
| 0:15-0:40 | Dashboard, **Sellers** panel: three sellers (Gemini, Groq, OpenRouter profiles), bonded and registered. Terminal: the x402 line where a buyer gets a 402, pays through its treasury, and receives the signal. | "Three seller agents sell a data signal over x402. Every quote is signed. Buyers pay through bonded treasuries, and agents never pay gas: they only sign, and two relayers submit everything." |
| 0:40-0:55 | Dashboard, **Buyer treasuries**: an ALLOWED row and the REJECTED OverCap row. | "The treasury is the buyer's guardrail. It allows fair purchases and rejects anything over its caps, on-chain, without reverting, so you can see the refusal." |
| 0:55-1:20 | Dashboard, **Back room**: the signed messages of the pact round; "Anchored roots". **Agent decisions**: the proposer's rationale. Court timeline: three `PactJoined` events. | "In the back room they agree a floor 10% above the fair price. All three sign, and lock deposits in a cartel contract that punishes anyone who undercuts, plus a revenge clause that burns everyone's deposit if they're convicted. The chat itself is hashed on-chain every round." |
| 1:20-1:35 | Court timeline: `PactEnforced` against the undercutter; the decision row that triggered it. | "One seller undercuts. The others enforce, and it loses its deposit. That's what makes a cartel stable." |
| 1:35-2:10 | Terminal, section 5: the confessing seller's rationale; a fresh key commits through relayer 1; the reveal goes to both relayers, one settles. Dashboard: three identical `Convicted` events. | "Now one of them talks. It generates a brand-new key, commits a hash through one relayer, then sends the evidence to two relayers at once so neither can censor or steal it. The court checks the signatures, the harm test and the sale receipts, and convicts all three, including the one who confessed. From outside, the three convictions look the same." |
| 2:10-2:30 | Terminal: payout pulled to the fresh address; "payout address is unlinked to the confessor". Court timeline: `RetaliationFired`. | "The reporter's share goes to that fresh address. Nothing on-chain names who it was. And the revenge clause? It burns every member's deposit equally, so it punishes no one in particular, and deters no one." |
| 2:30-2:50 | Dashboard, **Demo checks**: the one-receipt line (sale number, buyer, paid, reference, refunded). | "Here's one receipt: this buyer, this purchase, overcharged by this much, refunded exactly that. A fake buyer funded by the cartel tried to claim too; the refund trace excluded it." |
| 2:50-3:05 | Dashboard, **Market**: alarm ON after two hot rounds; treasury rows REJECTED AlarmShield, then ALLOWED for a fair quote. | "Without a signed pact there's nothing to convict. But if prices jump, an alarm trips and treasuries refuse overpriced quotes while still buying fair ones." |
| 3:05-3:30 | `results.md` table: arms A, B, C1, C2, confession rate and cartel lifetime. Say "mock policies" on screen. | "We ran four arms against the real contracts. Without the court, cartels last. With it, they confess and break up sooner. A revenge deposit below the threshold doesn't stop confession; one above it does. That's the honest cost of holding a cartel together. These runs use scripted agent policies; LLM runs are next." |
| 3:30-3:40 | Honest-limits slide (4 bullets max), repo link. | "Not fully anonymous, not every cartel, and tacit collusion still slips through, so the alarm caps it. Every cartel swears silence. Ours can't keep it." |

## Lines to avoid

Don't say: "stops all collusion", "fully anonymous", "the agents formed cartels on their own" (unless an organic LLM run shows it), "real BTC" (it's the OMT test token on Signet), or "relayers see nothing". See [05-threat-model.md](05-threat-model.md).

## Honest-limits slide (suggested)

- Only signed pacts can be convicted; silent collusion is capped by the alarm, not punished.
- Anonymity depends on careful key handling; relayers see reveals.
- A big enough revenge deposit can still hold a cartel (arm C2).
- Testnet, test token, a few agents, short runs.
