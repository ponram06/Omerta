# Step 8: finish the README and submit

**Goal:** a README a judge can read in 3 minutes and verify with one click per claim, an accurate AI disclosure, and a submission sent **before Sun 6 Dec, 20:30 IST** (the hard deadline is 22:30 IST; there are no late entries).

**Time:** 1-2 hours. **Needs:** the links from steps 1, 3, 6 and 7.

---

## Why the README matters most

ETHGlobal's round 1 is an **async read of the video, README and showcase text**. Roughly the top 20% go to live judging (Mon 7 Dec: 4-minute demo plus 3-minute Q&A). Partners judge their prizes separately. Criteria: Technicality, Originality, Practicality, Usability, WOW. The README must make every claim **checkable**.

## A. Update `README.md`

The current README has these sections: Status, How it works, Architecture, How to run, What the demo shows, Experiment results, Honest limits, Documentation. Edit it as follows.

**1. Top of the file (first screen):**

```markdown
# Omertà
Every AI cartel swears silence. Omertà pays whoever breaks it, and never names who did.

**Live site:** https://<your-vercel-url>   **Video:** <link>   **Network:** Tachi Signet (Bitcoin), chainId 1413695561
```

**2. Replace "Status (4 Dec 2026)"** with the true current state. For example: "Deployed on Tachi Signet; live story run on <date>; local chain: 38/38 checks, 81 contract tests; LLM runs: <n> (see Measured results)." If parts of Tachi didn't work, say exactly which (see step 3, "If Tachi does not work").

**3. Add "Live on Tachi Signet"** with the evidence table from step 3 F:

```markdown
## Live on Tachi Signet
| Evidence | Transaction / contract |
|---|---|
| OmertaCourt | [0x…](https://signet.tachibtcscan.com/address/0x…) |
| OmertaMarket | … |
| (every contract) | … |
| ALLOWED purchase (treasury guardrail) | [tx](…) |
| REJECTED purchase | [tx](…) or "local chain, see demo check 2" |
| Pact signed by 3 agents | [tx](…) |
| Sealed commitment | [tx](…) |
| Reveal: 3 members convicted, identical state | [tx](…) |
| Private payout pulled | [tx](…) |
| Refund to the overcharged buyer | [tx](…) |
```

Mark any row not run on Tachi as **"local chain"**.

**4. "Measured results":** keep the mock table, labelled *scripted mock policies*. Add the LLM table from step 4 with the **share of LLM decisions**. Lead with the honest headline (report v2.2, M3): "organic: X pacts, Y confessions; seeded: Z".

**5. Check "Honest limits"** matches `docs/reports/…Report.md` section 15 (see [09-scope-and-claims.md](09-scope-and-claims.md)).

**6. Add "Team and AI usage"** with the development-history disclosure from step 1 G and a link to `AI_USAGE.md`.

**7. "Prior work":** say leniency for AI agents is proposed in recent research, and that Omertà implements it with anonymity rather than inventing the idea. Cite the work in the report's section 4.

## B. Update `AI_USAGE.md`

- The website row and the D1-D26 decision range are already up to date (4 Dec).
- Add the **Human review** table from step 5.
- Add what humans changed during steps 3-5 (Tachi adapter fixes, review fixes), with commit links.

## C. Final repo checks

```
git status                                  # clean
git log --oneline | head -30                # logical import + real commits since
```

On GitHub, logged out:

- [ ] The README renders; every link opens (explorer, Vercel, video).
- [ ] Search the repo for `PRIVATE_KEY=0x`: only `.env.example` and the public Anvil test keys appear.
- [ ] `docs/planning/` is present and disclosed in the README.
- [ ] `AI_USAGE.md` is complete.

From a fresh clone, the commands still work:

```
git clone https://github.com/<you>/omerta && cd omerta
pnpm install && pnpm test:contracts && pnpm demo
```

## D. The submission form

Submit on the ETHGlobal Agentic Markets dashboard. Prepare these in a text file first, so you aren't typing under time pressure:

| Field | What to enter |
|---|---|
| Project name | Omertà |
| Short description | Anonymous leniency for AI agent cartels on Bitcoin: whoever turns in the cartel gets paid in secret. |
| Long description | The "Long" showcase text in `docs/08-demo-and-submission.md` (edit the numbers to your runs) |
| How it's made | Solidity on Tachi Signet (facet chains under the 1M gas cap, meta-transactions through two relayers, EIP-712 pacts and quotes, commit-reveal court); TypeScript agents (Gemini, Groq and OpenRouter brains with tool calls, validated), x402 sellers with a custom `omerta-quote` scheme, bonded buyer treasuries, an indexer reading Tachi receipt logs; Next.js website with a WebGL replay. Mention what was hard: the 1M gas cap and Tachi's VTXO gas. |
| GitHub repo | public URL from step 1 |
| Live demo | Vercel URL from step 6 |
| Video | link from step 7 |
| Partner prizes | **Tachi**: Best Agentic App on Bitcoin. (At most 3 partners; add ENS **only** if it was built so buyers discover sellers by ENS name, see step 9.) |
| AI usage | Point to `AI_USAGE.md` |

## E. Submit, then confirm

1. Submit by **20:30 IST**.
2. Re-open the submission page and check every field saved, and that the video plays.
3. Post a short message in the Tachi Telegram or partner channel with the live link and the court contract link. Partners judge their prize separately, and an easy-to-find link helps.
4. Prepare for live judging (Mon 7 Dec): a 4-minute live demo plus 3-minute Q&A. Rehearse the Q&A lines in `docs/08-demo-and-submission.md`.

---

## Final checklist (from the project report, section 16)

- [ ] Contracts deployed on Tachi Signet, with explorer links in the README
- [ ] At least one ALLOWED and one REJECTED treasury transaction linked (REJECTED may be local, labelled)
- [ ] A `CartelPact.enforce` transaction linked (Tachi or local, labelled)
- [ ] Commit, then reveal, then all members convicted (identical public state), then a private payout, linked
- [ ] RetaliatingCartel burning everyone equally, linked (local, labelled, unless added on Tachi)
- [ ] A repudiation protecting a framed seller (local drill, labelled)
- [ ] A wash-refund exclusion (local drill, labelled)
- [ ] Alarm, then treasury shield (local, labelled)
- [ ] Live, non-localhost demo link
- [ ] Public repo with commits; README with setup, architecture, prior work, economics, limits
- [ ] `AI_USAGE.md` with the human review; specs and prompts committed
- [ ] Results tables: four arms, mock and LLM runs reported separately, local sweep labelled
- [ ] Video 2-4 min, own voice, at least 720p
- [ ] Partner pick: Tachi
- [ ] Every link checked while logged out
- [ ] Submitted before 20:30 IST
