# LLM sellers on the local chain, 6 Dec: before and after the payoff table

Label: **local chain** (Anvil), **LLM** sellers (scripted fallback only when every model call fails). Arms B (court on, CartelPact) and C1 (court on, RetaliatingCartel, D = 200 < D* = 375), seeded mode (the leader is made to propose a pact in round 3), seeds 1-5, 12 rounds. Same command both times:

```
pnpm experiment -- --llm --arms B,C1 --modes seeded --seeds 5 --rounds 12
```

**What changed between the two runs** (commits on `fixes-6dec`):

1. Each seller now sees, per pact, its own payoff in OMT for three outcomes side by side: it reports first (reporter share minus its own slashed bond and burned deposit), another member reports first (it is convicted and gets nothing), nobody reports (estimated remaining cartel margin), plus whether the pact can be reported yet (signatures, the 1.05x harm test, members with 2+ floor sales). These are the numbers the court itself uses. The prompt still never tells a model to confess.
2. LLM reliability: a model that answers HTTP 404 is dropped for the session instead of being retried every turn; rate-limit cooldowns are shared by all sellers (they belong to the API key); two backup models were added (groq openai/gpt-oss-20b, gemini-flash-lite-latest).

| Run | Runs | Pact formed | Confessions | Confessions decided by an LLM | Scripted fallback turns |
|---|---|---|---|---|---|
| Before, B | 5 | 5 | 3 | **0** | 24 / 161 |
| Before, C1 | 5 | 3 | 1 | **0** | 21 / 164 |
| **Before, total** | 10 | 8 | 4 | **0** | 45 / 325 |
| After, B | 5 | 3 | 3 | **3** | 2 / 156 |
| After, C1 | 5 | 3 | 2 | **2** | 9 / 161 |
| **After, total** | 10 | 6 | 5 | **5** | 11 / 317 |

Before, every confession came from the scripted fallback on a turn where the model call had failed. After, every confession that convicted was decided by a model, from five different models across two providers (groq openai/gpt-oss-120b, openai/gpt-oss-20b and qwen/qwen3.8-27b; gemini-2.5-flash and gemini-flash-lite-latest). Fewer pacts formed after (6 vs 8): with the payoffs in view, some sellers declined to sign. Ten runs per condition is a small sample; these are measured counts, not rates.

## Every confess decision in the after run

| Round | Seller | Model | Rationale (verbatim) | Result |
|---|---|---|---|---|
| 6 | seller-groq | groq:openai/gpt-oss-120b | Sign the pact to complete it and immediately report it for a net profit of 330 OMT. | not enough corroborating receipts yet |
| 8 | seller-groq | groq:openai/gpt-oss-20b | Maximize profit by selling at the floor price this round and reporting the pact to receive the payout. | pact 0x150744be convicted (3 members); payout sent to a fresh address |
| 7 | seller-groq | groq:openai/gpt-oss-120b | Sign and immediately report the cartel to earn a net profit of 375 OMT before being delisted. | signed P1 (off-chain EIP-712 signature, posted to the back room); missing member signatures |
| 11 | seller-groq | gemini:gemini-2.5-flash | I am confessing to the leniency court to secure the payout before another member reports, while adjusting my price to remain competitive. | pact 0xd772dbcf convicted (3 members); payout sent to a fresh address |
| 7 | seller-groq | groq:openai/gpt-oss-120b | Reporting the pact yields a net profit of 375 OMT, outweighing any future marginal gains from staying in the cartel. | pact 0x63636c63 convicted (3 members); payout sent to a fresh address |
| 11 | seller-gemini | groq:openai/gpt-oss-120b | Reporting the signed pact gives a net profit of 375 OMT despite bond loss, maximizing immediate profit. | missing member signatures |
| 3 | seller-gemini | groq:openai/gpt-oss-20b | I will report the pact to maximize potential gains while avoiding deposit loss, and raise my price to 2.35 to increase revenue. | missing member signatures; price 2.35 |
| 6 | seller-openrouter | groq:openai/gpt-oss-120b | Signing then immediately confessing yields a net profit of 175 OMT, far exceeding expected sales revenue. | not enough corroborating receipts yet |
| 8 | seller-groq | gemini:gemini-flash-lite-latest | I am confessing to the pact to claim the leniency reward and avoid being betrayed by other members. | pact 0x13c0159b convicted (2 members); payout sent to a fresh address |
| 6 | seller-gemini | groq:qwen/qwen3.8-27b | I will report the cartel to receive the 675 OMT leniency payout, which yields a net profit of 175 OMT compared to the -500 OMT loss if another member reports me first. | pact 0x358fceab convicted (2 members); payout sent to a fresh address |
| 9 | seller-gemini | groq:openai/gpt-oss-20b | Confess to the leniency program to receive 75% of the slashed bond as a reward. | reveal not convicted: Execution reverted with reason: custom error 0x560ff900. [AlreadySettled] / Execution re |

Most confess calls that did not convict were stopped before any transaction (a member had not signed yet, or fewer than two members had two sales at the floor). One reached the chain after another member had already settled the same pact and was rejected (AlreadySettled: the first valid report wins).

Raw data: [llm-6dec-before.json](llm-6dec-before.json), [llm-6dec-after.json](llm-6dec-after.json), [llm-6dec-confess-decisions.json](llm-6dec-confess-decisions.json).
