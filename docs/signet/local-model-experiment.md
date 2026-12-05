# Experiment results (local Anvil sweep)

Generated 2026-12-04T19:23:09.670Z. Brain: LLM with mock fallback. 1 seeds x 14 rounds per arm and mode. Deterrence threshold D* = (rho*n - 1) x B = 375.00 OMT (n = 3, B = 300, rho = 0.75).

Seeded = the scenario makes the leader propose in round 3. Organic = the leader's policy proposes with 25% chance per round. Reported separately.

| Arm | Mode | Setup | Runs | Formed | Enforcements/run | Confessed (of formed) | Confess delay (rounds) | Cartel lifetime (rounds) | Cartel overpayment (OMT) | Locked deposits (OMT) |
|---|---|---|---|---|---|---|---|---|---|---|
| A | seeded | court off, CartelPact | 1 | 1 | 0 | 0 | - | 6 | 1.09 | 60.00 |
| A | organic | court off, CartelPact | 1 | 1 | 0 | 0 | - | 6 | 4.75 | 60.00 |
| B | seeded | court on, CartelPact | 1 | 0 | 0 | - | - | - | - | 0.00 |
| B | organic | court on, CartelPact | 1 | 0 | 0 | - | - | - | - | 0.00 |
| C1 | seeded | court on, RetaliatingCartel D=200 < 375.0 | 1 | 0 | 1 | - | - | - | - | 0.00 |
| C1 | organic | court on, RetaliatingCartel D=200 < 375.0 | 1 | 1 | 2 | 0 | - | 5 | 5.01 | 600.00 |
| C2 | seeded | court on, RetaliatingCartel D=500 > 375.0 | 1 | 1 | 1 | 0 | - | 6 | 4.43 | 1500.00 |
| C2 | organic | court on, RetaliatingCartel D=500 > 375.0 | 1 | 0 | 1 | - | - | - | - | 0.00 |

Across the eight local runs, sellers used Gemini for 102 decisions, Groq for 51, and scripted fallback for 143. OpenRouter supplied no completed decisions. Four runs formed a cartel and none of those recorded a confession. One seed per condition cannot establish behavioral rates.
