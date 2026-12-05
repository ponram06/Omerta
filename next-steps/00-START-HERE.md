# Omertà: what is left to do (start here)

This folder is for whoever takes Omertà from "works on a local chain" to "submitted to ETHGlobal". Read this page first, then work through the files in order. Each file is a complete, step-by-step guide to one task, ending with a "Done when" check.

The submission deadline is **Sun 6 Dec 2026, 22:30 IST**, with no late entries. Aim to submit by **20:30 IST** to leave 2 hours of buffer.

---

## 1. The project in one page

**Omertà is a leniency program for AI agent cartels, enforced by smart contracts on Bitcoin through Tachi.**

AI seller agents sell a data signal to AI buyer agents over x402 (HTTP 402 payments). If sellers secretly agree to fix a high price, they sign a pact and lock deposits in a contract that punishes anyone who undercuts. That signed pact is also evidence:

- Anyone holding it can turn it in from a fresh key. They commit a hash first, then reveal through two relayers, so neither relayer can censor or steal the confession.
- The court checks the signatures, the harm test (floor at least 1.05x the fair reference price) and that every member really sold at the floor (2 or more sales each).
- **Every** corroborated member is convicted identically in public, the confessor included. The protocol never names the reporter.
- The reporter is paid privately at the fresh address (75% of the slashed bonds, pulled any time within 30 days). Overcharged buyers are refunded from the rest.
- A cartel's revenge clause can only burn everyone's deposit equally, so it deters no one unless the deposit exceeds D* = (ρn − 1)B. That is 375 OMT for 3 members with 300 OMT bonds; arm C2 of the experiment shows it.
- Cartels that never sign anything can't be convicted, but a price alarm makes buyer treasuries refuse overpriced quotes.

**Pitch line:** *Every AI cartel swears silence. Omertà pays whoever breaks it, and never names who did.*

**Target prize:** Tachi "Best Agentic App on Bitcoin" ($1,000 / $500 / $250). The brief asks for agents that discover services, transact and act with verifiable safeguards, **deployed on Bitcoin Signet, with a working end-to-end flow**. ENS is optional and is the first thing to cut (see [09-scope-and-claims.md](09-scope-and-claims.md)).

The full design is in `docs/reports/Omerta_Complete_Project_Report.md` (v2.2). The numbered docs `docs/01` to `docs/10` go from basic to advanced.

---

## 2. What is already done and verified

Everything below was run on a Windows 11 machine and passes:

| What | Command | Result |
|---|---|---|
| Contracts | `pnpm test:contracts` | 81 Foundry tests pass, including gas caps (worst call 882k, worst deployment 918k, under Tachi's 1M cap) |
| Fit on the real Tachi node | `pnpm tachi:simulate` | every contract deployable, read-only, **nothing sent** |
| Types and unit tests | `pnpm typecheck`, `pnpm test` | green; 8/8 |
| End-to-end story + 8 attack drills | `pnpm demo` | `DEMO PASSED 38/38` on a local chain in about 1 minute |
| Four-arm experiment | `pnpm experiment` | A: no confession; B and C1: cartels confess and break; C2: a big revenge deposit holds the cartel |
| Website | `pnpm dashboard` | landing page, console with a 3D replay, court, agents, experiment, protocol pages |
| Handover zip | `pnpm zip` | no `.env` inside |

## 3. What is NOT done (this folder covers all of it)

| # | Task | Why it matters | Guide | Time |
|---|---|---|---|---|
| 1 | Publish the code to a public GitHub repo with a commit history | ETHGlobal requirement; missing history can disqualify | [01-publish-the-code.md](01-publish-the-code.md) | 1 h |
| 2 | Get Tachi Signet funds and fund the 3 gas keys | Nothing can be deployed without sats | [02-get-tachi-funds.md](02-get-tachi-funds.md) | 1-2 h, mostly waiting |
| 3 | Deploy to Tachi Signet and run the live story | **The Tachi prize requires a Signet deployment and a working flow** | [03-deploy-and-run-on-tachi.md](03-deploy-and-run-on-tachi.md) | 3-4 h, mostly waiting |
| 4 | Run the agents with real LLM brains | So far every run used scripted "mock" agents | [04-llm-runs.md](04-llm-runs.md) | 1 h |
| 5 | Human review of the AI-written code | ETHGlobal AI rules; money-moving code was never human-reviewed | [05-human-review.md](05-human-review.md) | 3-4 h |
| 6 | Put the website on Vercel | A live, non-localhost link | [06-website-on-vercel.md](06-website-on-vercel.md) | 30 min |
| 7 | Record the video | Required, 2-4 minutes, your own voice | [07-record-the-video.md](07-record-the-video.md) | 2-3 h |
| 8 | Finish the README and submit | The judges' first read | [08-readme-and-submission.md](08-readme-and-submission.md) | 1-2 h |
| - | Keep the scope and claims honest | What to say, what never to say, what not to add | [09-scope-and-claims.md](09-scope-and-claims.md) | read once |

## 4. Order and dependencies

```
 1 Publish code ─────────────────────────────────────────────┐ (commit after every later step)
 2 Tachi funds ──▶ 3 Deploy + live story ──▶ 6 Vercel ──▶ 7 Video ──▶ 8 README + submit
 4 LLM runs ───────────────────────────────▲
 5 Human review (in parallel with the waiting in 2 and 3) ─────────────────▲
```

- **Start step 2 first thing.** The faucet, the Signet confirmations and the vault deposit take real time (10-minute blocks). While you wait, do steps 1, 4 and 5.
- **Step 1 before everything else that changes code.** Then every later fix becomes a real commit, which is the honest history ETHGlobal wants.
- Steps 6, 7 and 8 need the Tachi explorer links from step 3.

## 5. Suggested schedule

| When | Do |
|---|---|
| Fri 4 Dec (evening) | Step 2: post on X, claim the faucet, deposit into the vault. Step 1: publish the repo. Read step 9. |
| Sat 5 Dec (morning) | Step 2: `pnpm keys`, fund, `pnpm tachi:check`. Step 3: deploy, start `pnpm tachi:demo`. |
| Sat 5 Dec (while the demo runs) | Steps 4 and 5. |
| Sat 5 Dec (evening) | Step 3: withdraw the refund, collect explorer links. Step 6: Vercel. |
| Sun 6 Dec (day) | Step 7: video. Step 8: README, final checks. **Submit by 20:30 IST.** |

If step 3 is stuck by Saturday evening, follow the fallback in [03-deploy-and-run-on-tachi.md](03-deploy-and-run-on-tachi.md#if-tachi-does-not-work) and ask in the Tachi Telegram at once.

## 6. Ground rules (read before touching anything)

1. **Never share `.env`.** It holds private keys and API keys. Don't paste it into chats, issues, screenshots or AI tools. It is git-ignored and left out of the zip; keep it that way.
2. **Every Tachi command that sends transactions is opt-in:** `pnpm tachi:deploy -- --yes` and `pnpm tachi:demo`. `pnpm tachi:check` and `pnpm tachi:simulate` are read-only.
3. **Quote only numbers you produced.** Regenerate results before quoting them, and say "local chain" or "Tachi Signet" every time.
4. **Mock runs are labelled mock.** Scripted agents show the mechanism works; they are not evidence about how LLMs behave.
5. **Keep the red-team framing.** `CartelPact` and `RetaliatingCartel` are labelled red-team harness code that exists to show leniency breaks even a contract-enforced cartel.
6. **Local first.** If something breaks, reproduce it with `pnpm demo` on the local chain before spending sats.

## 7. First 15 minutes after unzipping

Follow `SETUP.md` Part A. In short:

```
pnpm install
cp .env.example .env            # PowerShell: Copy-Item .env.example .env
pnpm test:contracts             # 81 tests
pnpm demo                       # ends with DEMO PASSED 38/38
pnpm dashboard                  # http://localhost:3000
```

Prerequisites: Node 20+, pnpm 9+, Foundry (`forge` and `anvil` on PATH). If all of that works, your machine is ready for every step in this folder.
