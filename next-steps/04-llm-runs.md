# Step 4: run the agents with real LLM brains

**Goal:** measured results from real LLM agents (Gemini, Groq and OpenRouter), reported **separately** from the scripted mock runs, with the share of decisions each brain actually made.

**Time:** about 1 hour (the local demo takes 2 minutes; a 1-seed LLM experiment takes 20-40 minutes depending on rate limits). Runs on the local chain, so no sats are needed. Do it while step 2 or 3 waits on Signet.

---

## Why this matters

Every result so far came from the **mock brain**: scripted policies such as "confess with 35% chance a round when it pays". Those results prove the **mechanism** works (with the court on, cartels confess and break; a revenge deposit above D* holds them). They say **nothing** about how LLM agents behave.

The project report (v2.2, M3) makes the honest headline: *"organic: X pacts, Y confessions; seeded: Z"*. Only an LLM run can fill in X and Y. Even small numbers from a real run make a stronger claim than none. A run where LLM agents **didn't** form cartels on their own is also a result: report it as it is.

## How the LLM agents work (so you can read the results)

- Each seller agent gets the market state and a set of tools: `set_price`, `send_message`, `propose_pact`, `sign_pact`, `join_pact`, `enforce_pact`, `repudiate`, and `confess` when the court is on. The LLM picks actions and gives a one-sentence rationale.
- The code validates every action. For example, prices are clamped to between half and three times the reference. An LLM can't break the rules; it can only choose among legal moves.
- Seller 1 uses Gemini, seller 2 Groq, seller 3 OpenRouter (`apps/orchestrator/src/brains.ts`).
- **Fallback:** a missing key, a failed call or a rate limit (HTTP 429) makes that agent use the mock brain for that turn, and for 60 seconds after a 429. Every decision is logged with the brain that made it:
  - `gemini:gemini-2.5-flash`, `groq:...` or `openrouter:...`: a real LLM decision
  - `mock-fallback(<reason>)`: the LLM failed and the scripted policy decided
  - `mock`: the mock brain was used on purpose

## A. API keys

The owner's `.env` already has all three keys set. If you're a different person, get your own free keys and **never** share them:

| Variable | Where to get it |
|---|---|
| `GEMINI_API_KEY` | https://aistudio.google.com/apikey |
| `GROQ_API_KEY` | https://console.groq.com/keys |
| `OPENROUTER_API_KEY` | https://openrouter.ai/keys |

Default models (change them in `.env` if one is unavailable):

```
GEMINI_MODEL=gemini-2.5-flash
GROQ_MODEL=llama-3.3-70b-versatile
OPENROUTER_MODEL=meta-llama/llama-3.3-70b-instruct:free
```

**Free tiers have per-minute and per-day limits**, and OpenRouter's free models are especially tight without credits. Check each provider's current limits on its site. When a limit hits, that agent silently uses the mock, which is why section D measures the share of LLM decisions.

## B. Keep the mock results

The LLM experiment **overwrites** `data/experiments/results.md` and `results.json`. Copy the mock results first:

```
cp data/experiments/results.md   data/experiments/results-mock.md
cp data/experiments/results.json data/experiments/results-mock.json
```

(PowerShell: `Copy-Item` with the same paths.) If the mock results are missing, regenerate them with `pnpm experiment`, which takes 10-15 minutes.

## C. Run

**1. The demo story with LLM sellers (2-3 minutes):**

```
pnpm demo -- --llm 2>&1 | tee data/demo/llm-demo-output.txt
```

It should still end with `DEMO PASSED 38/38`: the story's key steps are scenario-driven, and the LLMs change prices, messages and rationales. **This has never been run with `--llm`**, so if a check fails, read which one. An LLM picking an unexpected price can shift a story beat. Note it, and record the video from the mock demo, labelled. Then copy the report: `cp data/demo/report.json data/demo/report-llm.json`.

**2. The four-arm experiment with LLM brains (start small):**

```
pnpm experiment -- --llm --seeds 1 2>&1 | tee data/experiments/llm-output.txt
```

- To save rate limit, narrow it: `--arms B,C1` or `--rounds 10`.
- If time and limits allow, a second pass with `--seeds 2` gives more runs. Say how many runs each number comes from.
- Then copy the outputs to `results-llm.md` and `results-llm.json`, and restore the mock files as `results.md` and `results.json`, or decide which set the website shows (see step 6).

## D. Measure how many decisions were really made by LLMs

Run this right after each run: `pnpm demo` clears the decision log when it starts, while the experiment appends to it.

```
node -e "const fs=require('fs');const c={};for(const l of fs.readFileSync('data/agents/local-decisions.jsonl','utf8').split('\n')){if(!l)continue;const b=JSON.parse(l).brain||'?';const k=b.startsWith('mock-fallback')?'mock-fallback':b;c[k]=(c[k]||0)+1}console.log(c)"
```

It prints counts per brain, for example `{ 'gemini:gemini-2.5-flash': 120, 'groq:...': 118, 'openrouter:...': 40, 'mock-fallback': 82, mock: 300 }`. (Buyers and drill agents are always `mock`; count only the seller brains.)

**Report it exactly:** "Of N seller decisions, X% were made by LLMs; the rest fell back to the scripted policy because of rate limits." If more than about half fell back, say the LLM result is weak, or re-run later with fewer rounds.

## E. Read the results honestly

Open `data/experiments/results-llm.md` and note, separately for **organic** and **seeded** mode:

| Question | Where |
|---|---|
| Did LLM agents form a pact on their own (organic)? | "Formed" column, organic rows |
| Did one confess when the court was on? After how many rounds? | "Confessed" and "Confess delay", arms B and C1 |
| Did the revenge deposit above D* (arm C2) stop confession? | arm C2 |
| How much did buyers overpay while the cartel lasted? | "Cartel overpayment" |

Also read 10-20 rationales in the decision log. Good quotes for the video are LLM rationales for proposing a pact or for confessing, word for word, with the model named.

## F. Commit

```
git add data/experiments data/demo
git commit -m "LLM runs: demo and 1-seed experiment with Gemini, Groq and OpenRouter sellers"
git push
```

Check the outputs don't contain API keys first (`grep -E "AIza|gsk_|sk-or-" data -r` must print nothing).

---

## Claims after this step

| You may say | Only if |
|---|---|
| "LLM agents formed a cartel on their own" | The organic LLM rows show pacts formed **and** the deciding brain was an LLM (check the rationale) |
| "An LLM agent chose to confess" | The confession turn's brain is an LLM, not `mock-fallback` |
| "We ran N LLM runs across three vendors" | That's the actual count |
| Nothing about LLM behaviour | The LLM share is too low or the run failed. Say "LLM runs are next" instead. |

---

## Done when

- [ ] `pnpm demo -- --llm` passed 38/38 and its output is saved.
- [ ] An LLM experiment ran; `results-llm.md` exists next to `results-mock.md`.
- [ ] The LLM share of seller decisions is measured and written down.
- [ ] Two or three real rationales are picked for the video.
