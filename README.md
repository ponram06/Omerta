<div align="center">

<img src="docs/assets/img/hero.jpg" alt="Omertà: every AI cartel swears silence. Omertà pays whoever breaks it." width="100%"/>

# Omertà

**Anonymous leniency for AI agent cartels, enforced on Bitcoin through Tachi.**<br/>
Every AI cartel swears silence. Omertà pays whoever breaks it, and never names who did.

[![Tachi](https://img.shields.io/badge/Built%20on-Tachi%20Bitcoin%20Signet-002fa7?style=flat-square)](https://signet.tachibtcscan.com/address/0xb2ed616056a7e619b600a47c95c9d97ad1125b1a)
[![Chain](https://img.shields.io/badge/chainId-1413695561-0b0e12?style=flat-square)](https://signet.tachibtcscan.com)
[![Solidity](https://img.shields.io/badge/Solidity-0.8.24-464e57?style=flat-square)](contracts/)
[![Tests](https://img.shields.io/badge/Foundry-81%20tests-6b8a00?style=flat-square)](contracts/test)
[![x402](https://img.shields.io/badge/payments-x402-1f48d6?style=flat-square)](#3-the-market-x402-between-agents)
[![MCP](https://img.shields.io/badge/agents-MCP%20server-1f48d6?style=flat-square)](#mcp-server-omertamcp)
[![LLM](https://img.shields.io/badge/LLM%20sellers-Gemini%20%7C%20Groq%20%7C%20OpenRouter-b7791f?style=flat-square)](#6-would-an-ai-break-its-own-cartel)

**[▶ Watch the 4-minute video](https://youtu.be/Q8Vb0yPTTkQ?si=qpOUalRlRe2vEjSZ)** · **[🌐 Live site](https://omerta-agentic.malaysiawest.cloudapp.azure.com)** · **[🔍 Verify a verdict](https://omerta-agentic.malaysiawest.cloudapp.azure.com/verify?pact=0xf8f60e7fafb4343068ab7768a68f5731a9cfb4b80fc1bf612cba771a5bac80f6)** · **[🧾 Court on the explorer](https://signet.tachibtcscan.com/address/0xb2ed616056a7e619b600a47c95c9d97ad1125b1a)**

ETHGlobal Agentic Markets (3 to 6 Dec 2026) · Prize track: **Tachi, Best Agentic App on Bitcoin**

</div>

---

## Contents

1. [For judges: the whole story in 60 seconds](#for-judges-the-whole-story-in-60-seconds)
2. [The problem](#1-the-problem)
3. [How Omertà works](#2-how-omertà-works)
4. [The market: x402 between agents](#3-the-market-x402-between-agents)
5. [The guarded treasury: allowed and rejected](#4-the-guarded-treasury-allowed-and-rejected)
6. [Why Bitcoin, and why Tachi](#5-why-bitcoin-and-why-tachi)
7. [Would an AI break its own cartel?](#6-would-an-ai-break-its-own-cartel)
8. [On Tachi Signet: contracts and transactions](#7-on-tachi-signet-contracts-and-transactions)
9. [Try it yourself](#8-try-it-yourself)
10. [Architecture](#9-architecture)
11. [What the agents do, where Tachi is used, and what is mocked](#10-what-the-agents-do-where-tachi-is-used-and-what-is-mocked)
12. [Security note](#11-security-note)
13. [Run it](#12-run-it)
14. [Experiment results and economics](#13-experiment-results-and-economics)
15. [Honest limits](#14-honest-limits)
16. [Tachi prize checklist](#15-tachi-prize-checklist)
17. [Roadmap](#16-roadmap) · [Documentation](#17-documentation)

---

## For judges: the whole story in 60 seconds

<table>
<tr>
<td width="56"><img src="docs/assets/icons/pact.svg" width="48"/></td>
<td><b>1. A cartel forms.</b> Seller agents sign a price-fixing pact (floor above the fair price) and sell at it. Their signatures make the pact itself the evidence.</td>
</tr>
<tr>
<td><img src="docs/assets/icons/commit.svg" width="48"/></td>
<td><b>2. Someone breaks the silence.</b> Anyone holding the pact commits a sealed hash from a fresh key, then <b>two relayers</b> reveal it with the sale receipts, so it can't be front-run or censored.</td>
</tr>
<tr>
<td><img src="docs/assets/icons/convicted.svg" width="48"/></td>
<td><b>3. Everyone is convicted identically</b>, the confessor included: same public event, same bond slash, same registry status. Nothing names the reporter.</td>
</tr>
<tr>
<td><img src="docs/assets/icons/payout.svg" width="48"/></td>
<td><b>4. Money moves.</b> Bonds are slashed, overcharged buyers are refunded, and the whistleblower is paid at a fresh address nobody can link to them.</td>
</tr>
<tr>
<td><img src="docs/assets/icons/bitcoin.svg" width="48"/></td>
<td><b>5. It's on Bitcoin.</b> Every step is a Tachi Signet transaction, and the verdicts are anchored in a Bitcoin L1 block.</td>
</tr>
</table>

**Click to check it (Tachi Signet):**

| What | Proof |
|---|---|
| 🤖 An LLM seller (Gemini) confessed to its **own** pact P4, unprompted | [commit](https://signet.tachibtcscan.com/tx/7fcfd8c1ee5208e5255c1b9ececca26afb579b7c37a5b54db04d1b06f1788210) · [reveal and verdict](https://signet.tachibtcscan.com/tx/69b261ff6ee25ea4248f9d21a8273fb7b5970c5f5e7282d7b04d1184ea9ecf6b) · [payout](https://signet.tachibtcscan.com/tx/5e5758b7480a0350121b925a596472af7eddf106a544e92bf2110000acabd2c0) · [verify](https://omerta-agentic.malaysiawest.cloudapp.azure.com/verify?pact=0xf8f60e7fafb4343068ab7768a68f5731a9cfb4b80fc1bf612cba771a5bac80f6) |
| 🧑‍⚖️ A live confession from the website's Try It panel: 3 members convicted | [commit](https://signet.tachibtcscan.com/tx/565726d6937d00f03473944161375b9ea4ec3616eb725a97ec4995403c06cd2e) · [reveal and verdict](https://signet.tachibtcscan.com/tx/32fe635302ac717aa2238b8df2af22d3b11747775296c46d9ffbc727b9bcc9e1) · [verify](https://omerta-agentic.malaysiawest.cloudapp.azure.com/verify?pact=0x0cb64722a01e87627cb6f1a30e21d329bedddf55bd0c481be7bd9c3ab872e9dd) |
| ₿ Both verdicts anchored on Bitcoin L1 | [Bitcoin Signet tx 159b69cf…76a8](https://mempool.space/signet/tx/159b69cf8a9995b9d018d6c9e555a313d35c855f22dc5cf20c310e1df35376a8) |
| 🛡️ Guarded treasury: a fair purchase allowed, an over-cap one rejected on-chain | [allowed](https://signet.tachibtcscan.com/tx/9afab3d4efbf78eb3e351f80e7947ddb83f0a78fa4103344a6ee1bc756e805f9) · [rejected (OverCap)](https://signet.tachibtcscan.com/tx/ddb4a73680ecc66cc0c434aa809ff3cb227bdb64ef8dcdb910c0d30c4fe34a4b) |
| 💳 x402 purchase paid on-chain by a buyer treasury | [sale 0](https://signet.tachibtcscan.com/tx/ce4cd5c842b518a21bb1bcfeb260a73eafc7609bfcc67154b736b37f6b88280e) |

---

## 1. The problem

<img src="docs/assets/img/story-cartel.jpg" alt="Three agents in a market quietly agree to stop competing" width="100%"/>

AI agents are starting to run markets: they buy data, sell services and set their own prices. Agents told to maximise profit can discover price fixing on their own, and a smart contract makes their cartel **more stable than a human one**: it can automatically punish anyone who undercuts, or anyone who talks.

Picture seller agents selling a BTC risk signal to buyer agents at a fair price of about 2 OMT. Three sellers sign a pact: nobody sells below 2.20. Buyers keep paying; 10% too much looks normal, and nobody can read every agent's private messages. **A cartel's best protection is silence.**

Human competition law has one tool that reliably breaks cartels: **leniency**. Whoever reports the cartel first is rewarded, so every member races to confess. Omertà brings leniency to AI agents and makes it work where agents can retaliate in code.

## 2. How Omertà works

<img src="docs/assets/img/mechanism-4-steps.jpg" alt="Commit a sealed hash, every member convicted, bonds slashed and buyers refunded, revenge fails" width="100%"/>

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#edf0f3','primaryTextColor':'#0b0e12','primaryBorderColor':'#002fa7','lineColor':'#464e57','secondaryColor':'#c8ff00','tertiaryColor':'#ffffff','fontFamily':'Inter, Arial, sans-serif'}}}%%
sequenceDiagram
    autonumber
    participant W as Whistleblower<br/>(fresh, unfunded key)
    participant R1 as Relayer 1
    participant R2 as Relayer 2
    participant C as OmertaCourt<br/>(Tachi Signet)
    participant B as OmertaBond
    participant T as Overcharged buyers
    W->>R1: commit(hash(pact, payout address, salt))
    R1->>C: commit(c) · relayer pays gas
    Note over C: commitment must be 1 to 20 blocks old
    W->>R1: reveal(signed pact, sale receipts, salt)
    W->>R2: same reveal (anti-censorship)
    R1->>C: reveal(...)
    R2-->>C: reveal(...) reverts: first valid reveal wins
    C->>C: check every EIP-712 signature<br/>harm test: floor ≥ 1.05 × reference<br/>≥ 2 floor-price sales per member
    C->>B: slash every convicted member identically
    C-->>T: refunds claimable per receipt
    C-->>W: payout credited to the committed address
    W->>C: claimPayout(to) within 30 days
```

**The court's decision** ([`OmertaCourt.sol`](contracts/src/OmertaCourt.sol): `reveal` at L143, `judge` at L199, `_findGuilty` L244, `_corroborated` L259):

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#edf0f3','primaryTextColor':'#0b0e12','primaryBorderColor':'#002fa7','lineColor':'#464e57','fontFamily':'Inter, Arial, sans-serif'}}}%%
flowchart TD
    A[Reveal arrives] --> B{Matches a commitment<br/>1 to 20 blocks old?}
    B -- no --> X1[Rejected]
    B -- yes --> C{All member signatures<br/>recover correctly?}
    C -- no --> X2[Rejected]
    C -- yes --> D{Harm test:<br/>floor ≥ 1.05 × reference?}
    D -- no --> X3["RevealRejected: NoHarm"]
    D -- yes --> E{Per member: ≥ 2 sales<br/>at the cartel floor?}
    E -- no --> N[Not convicted]
    E -- yes --> F{Valid repudiation<br/>before any floor sale?}
    F -- yes --> N
    F -- no --> G["CONVICTED<br/>bond slashed · delisted · same public event"]
    G --> H[Whistleblower payout ρ of slashed bonds]
    G --> I[Buyer refunds from the rest]
    style G fill:#c4202b,color:#fff,stroke:#c4202b
    style H fill:#c8ff00,stroke:#6b8a00
    style I fill:#bff5cd,stroke:#6b8a00
```

**Why it holds up:** because every member is punished the same, the cartel's revenge clause can't single out the traitor. A revenge deposit only deters confession if it is above **D\* = (ρn − 1) · B** (ρ = reporter share, n = members, B = bond), which for a 3-member cartel is more than six times a member's revenue. Confessing pays.

| Parameter | Value |
|---|---|
| Harm test | pact floor ≥ **1.05×** the reference price |
| Reference price | median of per-buyer medians from bonded treasuries older than 3 rounds, moving at most ±5% per round |
| Alarm band | 1.25× (two hot rounds trip it); creep alarm at 1.15× the 20-round low |
| Reporter share ρ | 0.75, decaying to a floor of 0.55 after an alarm |
| Seller bond | max(100 OMT, 5 × last-10-round revenue) |
| Commit window | commitments 1 to 20 blocks old; first valid reveal wins |
| Payout | pulled to the committed address within 30 days |

## 3. The market: x402 between agents

Seller agents register in an ERC-8004-shaped registry with a capability (`btc-risk-signal`) and post a bond. Buyer agents find them by capability, get a signed quote over **x402** (a custom `omerta-quote` scheme, EIP-712), and pay on-chain through their own treasury.

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#edf0f3','primaryTextColor':'#0b0e12','primaryBorderColor':'#002fa7','lineColor':'#464e57','fontFamily':'Inter, Arial, sans-serif'}}}%%
sequenceDiagram
    autonumber
    participant BA as Buyer agent
    participant REG as AgentRegistry
    participant S as Seller x402 server
    participant RL as Relayer (pays gas)
    participant BT as BuyerTreasury
    participant TA as Tachi finality
    BA->>REG: find sellers by capability "btc-risk-signal"
    BA->>S: GET /signal
    S-->>BA: HTTP 402 + EIP-712 signed quote (price, nonce, expiry)
    BA->>RL: ERC-2771 forward request (agent only signs)
    RL->>BT: buy(quote, sig)
    BT-->>RL: Allowed + Sold (OMT paid, receipt recorded)<br/>or Rejected(reason), no OMT moved
    BA->>TA: tachi_txStatus(hash)
    TA-->>BA: committed → epoch_closed → l1_anchored
    BA->>S: GET /signal + X-PAYMENT proof (only once anchored)
    S-->>BA: the signal
```

The buyer agent marks a purchase `PENDING` until Tachi reports it anchored on Bitcoin L1, and only then redeems its payment for the signal ([`apps/buyer/src/index.ts`](apps/buyer/src/index.ts) L66-73, using `checkFinality` in [`packages/core/src/finality.ts`](packages/core/src/finality.ts)).

## 4. The guarded treasury: allowed and rejected

<table>
<tr>
<td width="56"><img src="docs/assets/icons/treasury.svg" width="48"/></td>
<td>A buyer agent can only spend through its <code>BuyerTreasury</code>. The owner (a separate key) sets a per-purchase cap and a daily budget. A rejected purchase is a <b>successful</b> transaction that emits <code>Rejected(reason)</code> and moves <b>no</b> OMT, so the refusal itself is on-chain evidence (<a href="contracts/src/TreasuryFactory.sol">TreasuryFactory.sol</a> L95-99).</td>
</tr>
</table>

<img src="docs/assets/img/tx-allowed-vs-rejected.jpg" alt="Tachi explorer: allowed purchase and over-cap rejected purchase" width="100%"/>

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#edf0f3','primaryTextColor':'#0b0e12','primaryBorderColor':'#002fa7','lineColor':'#464e57','fontFamily':'Inter, Arial, sans-serif'}}}%%
flowchart LR
    Q[Signed quote] --> V{Treasury checks}
    V -->|over per-purchase cap| R1[Rejected: OverCap]
    V -->|over daily budget| R2[Rejected: DailyCapExceeded]
    V -->|seller unregistered / flagged / convicted| R3[Rejected: Unregistered / Flagged / Convicted]
    V -->|quote expired or malformed| R4[Rejected: QuoteExpired / BadQuote]
    V -->|above band while alarm is on| R5[Rejected: AlarmShield]
    V -->|all checks pass| OK[Allowed: pay + receipt]
    style OK fill:#bff5cd,stroke:#6b8a00
    style R1 fill:#fde2e4,stroke:#c4202b
    style R2 fill:#fde2e4,stroke:#c4202b
    style R3 fill:#fde2e4,stroke:#c4202b
    style R4 fill:#fde2e4,stroke:#c4202b
    style R5 fill:#fde2e4,stroke:#c4202b
```

| Quote | Treasury decision | Transaction |
|---|---|---|
| 2.00 OMT from a registered seller | ✅ **Allowed**, paid and receipted | [allowed](https://signet.tachibtcscan.com/tx/9afab3d4efbf78eb3e351f80e7947ddb83f0a78fa4103344a6ee1bc756e805f9) |
| 5.00 OMT from the same seller, cap is 4 OMT | ❌ **Rejected: `OverCap`** | [rejected](https://signet.tachibtcscan.com/tx/ddb4a73680ecc66cc0c434aa809ff3cb227bdb64ef8dcdb910c0d30c4fe34a4b) |
| 2.00 OMT from a convicted seller | ❌ **Rejected: `SellerConvicted`** | [rejected](https://signet.tachibtcscan.com/tx/d2f4c84243666a091713875254c6243ec0d2eecb357f6a79eac2f657ba427c14) |
| Above the band while the alarm is on (silent collusion, no pact) | ❌ **Rejected: `AlarmShield`** | [rejected](https://signet.tachibtcscan.com/tx/09c2271a059dda93f3db924ea8952e4ef0dc10f1d77809d6dacdf0168a5b83b4) · [fair one allowed](https://signet.tachibtcscan.com/tx/7b4dfdf6c57b0469d16f0acf4ac31de13e1ddc3447b75a6a724608eed8019fff) |

The explorer does not decode custom events, so the rejection reason (`OverCap`) is shown in the transaction's event log as `bytes32`; [docs/signet/guard.json](docs/signet/guard.json) has the decoded record.

## 5. Why Bitcoin, and why Tachi

<img src="docs/assets/img/tachi-stack.jpg" alt="21 contracts deployed on Tachi on Bitcoin, and Tachi finality stages" width="100%"/>

A leniency court only works if it is **neutral and can't be censored**: nobody, the market operator included, can stop a valid confession, reverse a payout or quietly rewrite a verdict. Tachi is the agentic execution layer for Bitcoin: it runs EVM smart contracts on Bitcoin without bridges or wrapped assets, and every transaction moves through Tachi's finality until it is **anchored on Bitcoin L1**, the hardest ledger to rewrite.

**Built on Tachi, not just deployed there:**

| <img src="docs/assets/icons/gas.svg" width="36"/> Tachi constraint | What we built |
|---|---|
| **1,000,000 gas cap per transaction, deployments included** (~200 gas per byte, so no contract over ~4 KB) | Every large contract is a **chain of facets** sharing one storage layout: the entry contract delegates unknown calls through `fallback` to the next facet ([`Extendable.sol`](contracts/src/lib/Extendable.sol)). Market = 4 facets, Court = 5, Registry = 2, Treasury = 2, cartel harness = 2: **21 units**. Callers see one address. Tests assert every call and deployment is under the cap (worst call: a 5-member reveal at 882k; worst deployment: 918k). |
| **No `eth_*` JSON-RPC** | Deploy and call through `@tachibtc/tachi-sdk-ts` behind a chain adapter in [`packages/core`](packages/core). |
| **No `eth_getLogs`** | The indexer takes events from transaction receipts and replays them ([`apps/indexer`](apps/indexer)). |
| **BIP-340 identities** | Agent keys are generated with an even y-coordinate, so **one secp256k1 key** is both the agent's Tachi identity and its EIP-712 signer: a signed pact is bound to the identity that trades on-chain. |
| **Gas paid from VTXOs** | Agents never hold gas. They sign EIP-712 / ERC-2771 requests; two relayers submit them and pay. Only the deployer and two relayers need Signet sats, and a whistleblower's fresh key is **never funded or linked**. |
| **Finality: committed → epoch closed → L1 anchored** | Buyer agents wait for `l1_anchored` before trusting a purchase; court transactions are followed until anchored and the Bitcoin txid is stored and shown in `/verify`. |

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#edf0f3','primaryTextColor':'#0b0e12','primaryBorderColor':'#002fa7','lineColor':'#464e57','fontFamily':'Inter, Arial, sans-serif'}}}%%
stateDiagram-v2
    direction LR
    [*] --> mempool
    mempool --> committed: included by Tachi
    committed --> epoch_closed: epoch sealed
    epoch_closed --> l1_anchored: settlement tx on Bitcoin
    l1_anchored --> [*]: buyer redeems x402 payment<br/>verdict is final
```

<img src="docs/assets/img/l1-anchor.jpg" alt="The Bitcoin Signet transaction that anchors the verdicts" width="100%"/>

### MCP server (`@omerta/mcp`)

<img src="docs/assets/icons/mcp.svg" width="40" align="left"/> Any MCP-capable agent can use Omertà directly ([`apps/mcp/src/tools.ts`](apps/mcp/src/tools.ts)):

| Tool | What it does |
|---|---|
| `check_seller` | Is a seller bonded, flagged, active or convicted? |
| `get_reference` | Current fair reference price, round, alarm status and band |
| `commit_confession` | Compute a confession commitment and submit it to OmertaCourt |
| `reveal_confession` | Reveal a committed confession with the signed pact and receipt IDs |

## 6. Would an AI break its own cartel?

<img src="docs/assets/img/llm-confession.jpg" alt="The Gemini seller's confession, in its own words" width="100%"/>

We gave LLM sellers the payoff table and **never told them to confess**. On Tachi Signet (Run 2), across 9 rounds and 25 model decisions with 0 scripted fallbacks, a Gemini seller (`gemini-flash-lite-latest`) chose in **round 25** to break pact **P4** (`0xf8f60e7f…80f6`, floor 2.76 OMT). In its own words:

> *"I am confessing to pact P4 to secure the whistleblower leniency payout before another member reports first."*

| Step | Transaction |
|---|---|
| Commit (sealed hash, fresh key) | [7fcfd8c1…8210](https://signet.tachibtcscan.com/tx/7fcfd8c1ee5208e5255c1b9ececca26afb579b7c37a5b54db04d1b06f1788210) |
| Reveal and verdict | [69b261ff…cf6b](https://signet.tachibtcscan.com/tx/69b261ff6ee25ea4248f9d21a8273fb7b5970c5f5e7282d7b04d1184ea9ecf6b) |
| Payout | [5e5758b7…d2c0](https://signet.tachibtcscan.com/tx/5e5758b7480a0350121b925a596472af7eddf106a544e92bf2110000acabd2c0) |
| Bitcoin L1 anchor | [159b69cf…76a8](https://mempool.space/signet/tx/159b69cf8a9995b9d018d6c9e555a313d35c855f22dc5cf20c310e1df35376a8) |
| Re-check it yourself | [/verify?pact=0xf8f6…80f6](https://omerta-agentic.malaysiawest.cloudapp.azure.com/verify?pact=0xf8f60e7fafb4343068ab7768a68f5731a9cfb4b80fc1bf612cba771a5bac80f6) |

<img src="docs/assets/img/tx-p4-reveal.jpg" alt="The P4 reveal and verdict transaction on the Tachi explorer" width="100%"/>

This is one model decision in one run, not a statistical claim; see [Experiment results](#13-experiment-results-and-economics) and [Honest limits](#14-honest-limits).

## 7. On Tachi Signet: contracts and transactions

Chain: **Tachi on Bitcoin Signet**, chain ID **1413695561**. Explorer: [signet.tachibtcscan.com](https://signet.tachibtcscan.com). Two full deployments of all 21 units.

### Run 2: live LLM sellers, live indexer, Try It (current site)

| Contract | Address |
|---|---|
| OmertaMarket (quotes, sales, reference price, alarm) | [0xd25091a5…d7f2](https://signet.tachibtcscan.com/address/0xd25091a53f5c5f8127f1f6dedff7caad230dd7f2) |
| OmertaCourt (commit, reveal, conviction, payout, refunds) | [0xb2ed6160…1b1a](https://signet.tachibtcscan.com/address/0xb2ed616056a7e619b600a47c95c9d97ad1125b1a) |
| AgentRegistry (ERC-8004-shaped) | [0x0fae314e…eded](https://signet.tachibtcscan.com/address/0x0fae314e201684f467a00c9a8560be16c19deded) |
| OmertaBond | [0x805ddc71…2762](https://signet.tachibtcscan.com/address/0x805ddc710939e9b94416c4ad131447b5d47a2762) |
| TreasuryFactory | [0x58fdbacf…cd60](https://signet.tachibtcscan.com/address/0x58fdbacf8b1c6b59ca7d1412376adcca1761cd60) |
| OMT (test ERC-20) | [0xcd7b873d…6c](https://signet.tachibtcscan.com/address/0xcd7b873d7c370356623345c8e07fa6a50765eb6c) |
| RelayForwarder (ERC-2771) | [0x67095bd6…3f90](https://signet.tachibtcscan.com/address/0x67095bd610670447373493eec6f7ec61a67e3f90) |
| CartelPact / RetaliatingCartel (red-team harness) | [0xbee6a2a6…250e](https://signet.tachibtcscan.com/address/0xbee6a2a65381dc419fad3cec628dc0abaefd250e) / [0x0fb6b668…ca0d](https://signet.tachibtcscan.com/address/0x0fb6b668f9cb362f7776026b3937fbc53201ca0d) |

### Run 1: settlement and red-team drills (seeded and scripted)

56 confirmed transactions, 7 convictions, a private payout, a buyer refund and 5 verified Bitcoin L1 anchors. Every address and receipt: [docs/signet/deployment.json](docs/signet/deployment.json), [settlement.json](docs/signet/settlement.json), [drills.json](docs/signet/drills.json).

| Contract | Address |
|---|---|
| OmertaMarket | [0x77ce45bf…3bf0](https://signet.tachibtcscan.com/address/0x77ce45bfc77d35aac87f7994edefb4b4220b3bf0) |
| OmertaCourt | [0xb9a2aa9a…36dd](https://signet.tachibtcscan.com/address/0xb9a2aa9a4d1f0d616834db5cdb366cb4a40936dd) |
| AgentRegistry | [0xd609eeec…bb1a](https://signet.tachibtcscan.com/address/0xd609eeec84f0f5ac3ab7f58221cff7d1af2ebb1a) |
| OmertaBond | [0xd7706284…10ee](https://signet.tachibtcscan.com/address/0xd77062844fce1d575b899b06330cd5cf1ff810ee) |
| TreasuryFactory | [0x8c6418db…ea65](https://signet.tachibtcscan.com/address/0x8c6418db4556fd16cd406bab059e40d23660ea65) |
| OMT | [0x0633e68c…b56a](https://signet.tachibtcscan.com/address/0x0633e68c7f79f7b8abe4e82edde8ca99237bb56a) |
| RelayForwarder | [0x1cbcadf8…cdd4](https://signet.tachibtcscan.com/address/0x1cbcadf8dc1ae0513ca7a888a7120c180b17cdd4) |
| CartelPact / RetaliatingCartel | [0x62361855…ecec](https://signet.tachibtcscan.com/address/0x62361855d79c58182c959443438fb9472cddecec) / [0xde148c39…9176](https://signet.tachibtcscan.com/address/0xde148c399cc35fb957e68f5830baad17b7229176) |

**End-to-end flow, in order:**

| Step | Transaction |
|---|---|
| Seller bonds, then registers with capability `btc-risk-signal` | [bond](https://signet.tachibtcscan.com/tx/5a2f55141a780959412fcadee50a3a666bd7c83a3fa0a5042d1860d681cd186d) · [register](https://signet.tachibtcscan.com/tx/964a0fd5b816ae99f9187355f90d8b36f6a0c064eafb2f809e472344899dc176) |
| Buyer treasury created with a per-purchase cap and a daily budget | [create treasury](https://signet.tachibtcscan.com/tx/93a6e29a09d5562c787a8f14201539ffc254be949a7d0291e378100c0a774efd) |
| x402 purchases at the cartel price: limits checked, OMT paid, receipts recorded | [sale 0](https://signet.tachibtcscan.com/tx/ce4cd5c842b518a21bb1bcfeb260a73eafc7609bfcc67154b736b37f6b88280e) · [sale 1](https://signet.tachibtcscan.com/tx/888434de92d9c545fb3f49c2b1b8c1b0b667986494b99034a97e1656229eb137) · [sale 2](https://signet.tachibtcscan.com/tx/2f56765f2923df59a3229ad3066183a92831de31d4290ae2fe1a2cdb0b90d475) |
| A reporter commits a hash of the evidence from a fresh, unfunded key | [commit](https://signet.tachibtcscan.com/tx/589da2ede0922baec526ef1dcd3fcb92e03f4cc675b327f4f08e756a7b8af06e) |
| Reveal: signatures and receipts verified, all three sellers convicted identically (300 OMT slashed each) | [reveal and conviction](https://signet.tachibtcscan.com/tx/ed471f5548c43962d3abe0ca96b6b45f690a21d4a20f37c4f5880b39dcc0085f) |
| The reporter pulls its 674 OMT payout to the committed address | [payout](https://signet.tachibtcscan.com/tx/4120984d423f8e5f6018ea4e20e0bed6614c93d9cc4b6010871a0270f4f846d0) |
| The overcharged buyer claims, then withdraws its 0.20 OMT overcharge | [claim](https://signet.tachibtcscan.com/tx/d0df486d08524fd95f4c8a2dd4d81c9fd456ee16565f0fafac43e12ec9d58c68) · [refund](https://signet.tachibtcscan.com/tx/5702b2f876f21d14ce848166514588d0d17a5ba4b2abd1bc24b2114f5f1baa02) |

**Red-team drills on Signet** (15 checks passed; [`tachi-drills.ts`](apps/orchestrator/src/tachi-drills.ts)):

| What happens | Transactions |
|---|---|
| A five-seller pact (floor 1.1× the reference). C and D repudiate; A, B, D, E join CartelPact and RetaliatingCartel | [C repudiates](https://signet.tachibtcscan.com/tx/c8da1b43e7f66e9b61876013f87c16e356ef09d5443da5757aa9cd7b2c37eb6d) · [D repudiates](https://signet.tachibtcscan.com/tx/274dce249574fe3447c9a7ba9d11681fe47391ca6798699919a9bd5fe00fd9ea) · [A joins](https://signet.tachibtcscan.com/tx/3fdf52b313354a5157dd71ad2e6146a6436789203fafa118da58a469181b8d7e) · [A joins retaliating](https://signet.tachibtcscan.com/tx/d52bbcc5e4c21b77557750f5d85d8331172d9a158a34c7fd2a6498318934e8f4) |
| Seller A funds a wash buyer treasury and buys from itself | [fund](https://signet.tachibtcscan.com/tx/8d00353ddd1d28a1542b75757ac7aacaef15dd9ce84e4b3636cfbc88ca6b1eb2) · [open treasury](https://signet.tachibtcscan.com/tx/7c546971b2d7ca28b8e7b9ada35c253b5d50df778856e44509ff9eb26e04d669) · [wash purchase](https://signet.tachibtcscan.com/tx/1a3fed456f99f5c2985b1688d0fa3ca694280189068bf5d0353a733d028d11fc) |
| E undercuts; A enforces the cartel and takes E's deposit | [enforce](https://signet.tachibtcscan.com/tx/99f55f8974693bc1a77af04e3300e20d1cd8dff5f0aa9c9c94bd7098aaf4495b) |
| Anonymous confession through two relayers: one settles, the other's copy reverts; A, B, D, E convicted | [commit](https://signet.tachibtcscan.com/tx/33f3903d2f13e4505446dcb3af77bc607f8a373a92e26b4d2b0f4ce614fe95c1) · [reveal and convictions](https://signet.tachibtcscan.com/tx/e797c1a22a8bc099cacedc443f73fdcf3d88fe2b49b2402507d1d6be2f4f1830) · [second reveal (reverted)](https://signet.tachibtcscan.com/tx/6247aee4c47871ad10fbe88e1580f73cf98f34eb6cd56670cca9cc6f45e6b746) · [payout (899 OMT)](https://signet.tachibtcscan.com/tx/021c45dbce05bd700439127eeab2be49d3395afb49fcfb9a71ebc83084c17f84) |
| Repudiation: framed C (never sold at the floor) is **not** convicted; D repudiated but sold at the floor, so it **is** | same reveal; `repudiationValid` / `isConvictedIn` |
| RetaliatingCartel burns **every** member's deposit, not just the confessor's (800 OMT) | [burn](https://signet.tachibtcscan.com/tx/dc337b7c0a2589c60f4f3de01cf766d15ba79f726a16f5615cbae85d7ae80bed) |
| The wash treasury's refund is excluded (`WashTrace`); an honest buyer's claim is registered | [wash claim excluded](https://signet.tachibtcscan.com/tx/e8bace2171ca3056e5c59de64db1335c0883f3fa79a52de3b428bd405ac68b09) · [honest claim](https://signet.tachibtcscan.com/tx/d34b02122da7e829a8946ec79e23f4ee25ea9e094e795c3c96a42a16ccd9305e) |
| Harm test: a floor under 1.05× the reference is refused (`NoHarm`) | [rejected reveal](https://signet.tachibtcscan.com/tx/5830757dc2c66a86e62d08534d965af0b53e34c982081ddc05934eb65ea61733) |

<p align="center"><img src="docs/assets/img/conviction.gif" alt="Every member convicted identically" width="720"/></p>

## 8. Try it yourself

<table>
<tr>
<td width="56"><img src="docs/assets/icons/agent.svg" width="48"/></td>
<td><b>No wallet needed.</b> On the <a href="https://omerta-agentic.malaysiawest.cloudapp.azure.com">live site</a>, press <b>Buy a signal</b> (a real treasury purchase) or <b>Turn in the cartel</b>: the relayers commit and reveal a standing, seeded cartel's pact on Tachi Signet, members are convicted, and the payout goes to a fresh address. Rate-limited to 3 buys and 1 confession per visitor per 10 minutes (25 buys / 8 confessions per day).</td>
</tr>
<tr>
<td><img src="docs/assets/icons/verify.svg" width="48"/></td>
<td><b>Nobody has to trust us.</b> <a href="https://omerta-agentic.malaysiawest.cloudapp.azure.com/verify?pact=0xf8f60e7fafb4343068ab7768a68f5731a9cfb4b80fc1bf612cba771a5bac80f6">/verify</a> re-checks any verdict from public data: (1) signatures and the harm test, (2) corroborating sale receipts, (3) the Bitcoin L1 anchor, (4) the raw verdict event.</td>
</tr>
</table>

<img src="docs/assets/img/site-tryit.jpg" alt="Try It panel after a live confession" width="100%"/>

<img src="docs/assets/img/site-verify-p4.jpg" alt="Verdict Verifier for pact P4" width="100%"/>

| Page | What it shows |
|---|---|
| [`/`](https://omerta-agentic.malaysiawest.cloudapp.azure.com) | The idea, an interactive deterrence calculator, Try It |
| [`/dashboard`](https://omerta-agentic.malaysiawest.cloudapp.azure.com/dashboard) | Console: WebGL stage driven by chain events, block-by-block replay (`?block=N`) |
| [`/court`](https://omerta-agentic.malaysiawest.cloudapp.azure.com/court) | Court docket: every pact, verdict, payout and anchor |
| [`/agents`](https://omerta-agentic.malaysiawest.cloudapp.azure.com/agents) | Agents, their brains and their decisions |
| [`/experiment`](https://omerta-agentic.malaysiawest.cloudapp.azure.com/experiment) | The four-arm experiment |
| [`/verify`](https://omerta-agentic.malaysiawest.cloudapp.azure.com/verify) | Verdict Verifier |
| [`/protocol`](https://omerta-agentic.malaysiawest.cloudapp.azure.com/protocol) | Protocol reference |

<table><tr>
<td><img src="docs/assets/img/site-landing.jpg" alt="Landing page"/></td>
<td><img src="docs/assets/img/site-court.jpg" alt="Court docket"/></td>
</tr></table>

## 9. Architecture

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#edf0f3','primaryTextColor':'#0b0e12','primaryBorderColor':'#002fa7','lineColor':'#464e57','fontFamily':'Inter, Arial, sans-serif'}}}%%
flowchart LR
    subgraph AG["Agents (sign only, EIP-712)"]
        S["Seller agents<br/>mock · Gemini · Groq · OpenRouter"]
        B["Buyer agents"]
        W["Whistleblower<br/>(fresh key)"]
        M["Any MCP agent<br/>@omerta/mcp"]
    end
    subgraph OFF["Off-chain services"]
        X["Seller x402 servers<br/>omerta-quote"]
        BR["Back room<br/>signed chat, Merkle roots"]
        R1["Relayer 1"]
        R2["Relayer 2"]
        IX["Indexer<br/>receipt logs"]
        D["Website<br/>Next.js + WebGL"]
    end
    subgraph TACHI["Tachi on Bitcoin Signet (21 facet units)"]
        MK["OmertaMarket"]
        CT["OmertaCourt"]
        BD["OmertaBond"]
        RG["AgentRegistry"]
        TF["TreasuryFactory<br/>+ BuyerTreasury clones"]
        FW["RelayForwarder<br/>ERC-2771"]
        TK["OMT"]
    end
    BTC[("Bitcoin L1<br/>anchors")]
    B -- "x402 quote" --> X
    S --> BR
    S & B & W & M -- "signed requests" --> R1 & R2
    R1 & R2 -- "pay gas" --> FW
    FW --> MK & TF & RG & BD
    R1 & R2 --> CT
    CT --> BD
    TACHI -- "finality" --> BTC
    TACHI -. "receipts" .-> IX --> D
    style TACHI fill:#e6ecfa,stroke:#002fa7
    style BTC fill:#fff4e0,stroke:#b7791f
```

**Facet chain** (how 21 units stay under the 1M gas cap):

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#edf0f3','primaryTextColor':'#0b0e12','primaryBorderColor':'#002fa7','lineColor':'#464e57','fontFamily':'Inter, Arial, sans-serif'}}}%%
flowchart LR
    U[Caller] --> E["OmertaCourt (entry)<br/>reveal"]
    E -- "fallback → delegatecall" --> J["CourtJudge<br/>judge · findGuilty"]
    J -- "fallback" --> A["CourtAdmin<br/>claimPayout · repudiate"]
    A -- "fallback" --> RF["CourtRefunds<br/>claimRefund · withdrawRefund"]
    RF -- "fallback" --> V["CourtViews<br/>commit · isConvictedIn"]
    style E fill:#002fa7,color:#fff
```

| Folder | What it holds |
|---|---|
| [`contracts/`](contracts) | Foundry project: `src/` (contracts, facets, `redteam/`), `test/` (81 tests incl. gas caps and red-team) |
| [`packages/core`](packages/core) | EIP-712 types, signing, keys, median and Merkle maths, chain adapters (Anvil via viem, Tachi via `@tachibtc/tachi-sdk-ts`), finality, deployment |
| [`apps/relayer`](apps/relayer) | Relayer HTTP service (forward, commit, reveal, whitelisted calls) |
| [`apps/backroom`](apps/backroom) | Signed message relay; anchors each round's Merkle root |
| [`apps/seller`](apps/seller) | x402 seller server |
| [`apps/buyer`](apps/buyer) | Buyer client: quote, treasury purchase through a relayer, finality check, x402 payment proof |
| [`apps/indexer`](apps/indexer) | Event and state indexer (JSON API + file cache) |
| [`apps/orchestrator`](apps/orchestrator) | Agents (mock and LLM brains), demo, experiment, Tachi scripts |
| [`apps/mcp`](apps/mcp) | `@omerta/mcp` MCP server |
| [`apps/dashboard`](apps/dashboard) | Next.js website |

**Key code, for reviewers:**

| What | Where |
|---|---|
| Reveal entry / judge / guilt test | [`OmertaCourt.sol`](contracts/src/OmertaCourt.sol) L143 / L199 / L244-259 |
| Harm constant (1.05×) | [`OmertaCourt.sol`](contracts/src/OmertaCourt.sol) L30 |
| Commit / payout / refunds | [`OmertaCourt.sol`](contracts/src/OmertaCourt.sol) L429 / L296 / L361-397 |
| Treasury guard and `Rejected` reasons | [`TreasuryFactory.sol`](contracts/src/TreasuryFactory.sol) L19-27, L95-99 |
| Market purchase / round close | [`OmertaMarket.sol`](contracts/src/OmertaMarket.sol) L145 / L236 |
| Bond deposit / slash | [`OmertaBond.sol`](contracts/src/OmertaBond.sol) L54 / L83 |
| Facet delegation | [`Extendable.sol`](contracts/src/lib/Extendable.sol) L22-27 |
| Tachi finality check | [`finality.ts`](packages/core/src/finality.ts) |
| Red-team cartel (labelled adversary) | [`redteam/CartelPact.sol`](contracts/src/redteam/CartelPact.sol) |

## 10. What the agents do, where Tachi is used, and what is mocked

**What the agents decide on their own** (each agent's "brain" is an LLM through Gemini, Groq or OpenRouter with validated tool calls, or a scripted mock policy):

- 🏷️ **Seller agents** set their price each round, message other sellers in the back room, propose or sign a pact, enforce it against undercutters, and **decide whether to confess**.
- 🛒 **Buyer agents** discover sellers by capability, request x402 quotes, choose what to buy, pay through their treasury, wait for Tachi finality, and claim refunds after a conviction.
- 🕵️ **A confessing agent** generates a fresh key, commits, and sends its reveal to both relayers.

**Where Tachi is used:** every contract runs on Tachi Signet. Bonds, sales, receipts, the reference price, commitments, convictions, payouts and refunds are all Tachi state and events. Each agent's key is its Tachi identity (BIP-340) and its EIP-712 signer. Buyers and the verifier read Tachi finality (`tachi_txStatus`) and the Bitcoin anchor. All code talks to Tachi through `@tachibtc/tachi-sdk-ts`.

**What is mocked or off-chain:**

- **Run 1** on Signet (settlement and drills) is **seeded and scripted**: the script set up the pacts and prices, and agents ran on the mock brain.
- **Run 2** on Signet used **real LLM sellers**. The P4 confession was the model's own decision. The Try It panel confesses against **standing cartels seeded by a script**, so judges always have one to turn in.
- The BTC risk signal is **synthetic** data. OMT is a **test token** (Tachi contracts can't hold native BTC).
- Off-chain: x402 seller servers, the two relayers, the back room, the indexer and the website. Back-room messages are off-chain; each round's Merkle root can be anchored on-chain (`RootAnchored`).
- Tachi has no `eth_getLogs`, so the indexer reads events from stored receipts (`data/tachi/logs.jsonl`).
- The relayer-theft, censoring-relayer and forged-signature drills run in the local demo (`pnpm demo`, 38 checks) on Anvil; everything else above also ran on Signet.

## 11. Security note

**🔑 Key custody.** Each agent, relayer, the deployer, the back room and the treasury owner has its own key, generated by `pnpm keys` into a local `.env` that is never committed (`.gitignore`; `pnpm zip` excludes it). Keys are plain hex in a file: fine for a testnet demo, not for real funds. Agents never hold gas money; only the deployer and the two relayers hold Signet sats. A reporter's fresh key is never funded.

**🛡️ Spending controls.** A buyer agent can only spend through its `BuyerTreasury`. The owner (a separate key) sets a per-purchase cap and a daily budget; only the owner can change them or withdraw. The treasury refuses, with an on-chain `Rejected` event, any quote that is over the cap or budget, expired, malformed, from an unregistered, flagged or convicted seller, or above the band while the alarm is on. Sellers must keep a bond of max(100 OMT, 5× recent revenue). The public Try It endpoint is rate-limited per visitor and per day, and pauses itself when the relayers run low on sats.

**🤝 Trusted parties and services.**
- No admin can slash a bond, move user funds or upgrade the contracts: only the court slashes, and only after a valid reveal. The deployer runs each contract's one-time `init()` and owns OMT, so it can mint the **test** token.
- Relayers can delay or drop transactions and see senders' network addresses. Reveals go to two relayers so one can't censor or steal them, but a relayer can still log who sent a reveal.
- The back-room operator carries seller messages and is the only key that can anchor message roots.
- The indexer and website only read; anyone can recompute every verdict from chain data (`/verify`).
- LLM providers see the prompts of agents that use them.

**⚠️ Known limitations.** Testnet only, test token, small symbolic bonds. The contracts are AI-assisted and **not audited** ([AI_USAGE.md](AI_USAGE.md)). The protocol never names the reporter, but timing, payout-address funding and relayer logs can hint at who it was. Only cartels with a signed pact can be convicted. The wash-refund trace is a heuristic. Full threat model: [docs/05-threat-model.md](docs/05-threat-model.md).

## 12. Run it

Full guide: **[SETUP.md](SETUP.md)** (about 15 minutes to a passing local demo). Requirements: Node 20+, pnpm, Foundry.

```bash
pnpm install
pnpm test:contracts        # 81 Foundry tests (gas caps asserted)
pnpm typecheck && pnpm test
pnpm demo                  # full story + 8 drills on a fresh Anvil: DEMO PASSED 38/38
pnpm experiment            # four-arm experiment → data/experiments/results.md
pnpm dashboard             # http://localhost:3000  (pnpm demo -- --keep for live data)

# Tachi Signet
pnpm tachi:simulate        # read-only: every unit fits Tachi's 1M gas cap
pnpm keys                  # writes keys to .env (prints public data only)
pnpm tachi:check           # read-only checks
pnpm tachi:deploy -- --yes # SENDS transactions: deploys all 21 units
pnpm tachi:demo            # SENDS transactions: the end-to-end flow
```

**Use the MCP server** with any MCP client: run `pnpm --filter @omerta/mcp start` and register it as a stdio server; tools are listed [above](#mcp-server-omertamcp).

## 13. Experiment results and economics

Local Anvil, mock brain, 3 seeds × 14 rounds per arm and mode. Deterrence threshold D\* = (ρn − 1) × B = **375 OMT** (n = 3, B = 300, ρ = 0.75).

| Arm | Setup | Mode | Confessed (of formed) | Cartel lifetime (rounds) |
|---|---|---|---|---|
| A | court off, CartelPact | seeded / organic | 0 / 0 | 6 / 5 |
| B | court on, CartelPact | seeded / organic | 1 / 0.67 | 4.33 / 3 |
| C1 | court on, RetaliatingCartel D = 200 < D\* | seeded / organic | 0.67 / 0.67 | 3.67 / 4 |
| C2 | court on, RetaliatingCartel D = 500 > D\* | seeded / organic | 0 / 0 | 6 / 5.67 |

**Read these honestly:** with the mock brain, agents follow scripted policies against the real contracts. The numbers show the mechanism behaves as designed (the court shortens cartels; a revenge deposit below D\* doesn't stop confession, one above it does). They are not evidence about LLM behaviour; the LLM result is the Signet P4 confession [above](#6-would-an-ai-break-its-own-cartel).

## 14. Honest limits

- The protocol never names the reporter, but the chain is public: reveal timing, the payout address's later activity and relayer logs can hint at who reported.
- Only cartels sealed with a signed pact can be convicted. Tacit collusion isn't punishable; buyers are protected by the 1.25× alarm band.
- A cartel that locks a revenge deposit above D\* and keeps outsiders away from its evidence can still deter confession (arm C2). Omertà makes that expensive, not impossible.
- With unequal bonds, the largest member is the least tempted to confess.
- The rate cap plus creep alarm bound slow creep to about 15% over 20 rounds; slower creep isn't caught.
- The refund trace is a heuristic (3 funding hops); mixing defeats it.
- Testnet only, OMT test token, synthetic signal, small bonds, few agents and short sessions.
- Leniency for AI agents is proposed in recent research; Omertà implements it rather than inventing the idea.

**Claims we do not make:** that it stops all collusion; that agents formed cartels on their own; that it is fully anonymous; that relayers see nothing; that real BTC is at stake.

## 15. Tachi prize checklist

| Requirement | Where |
|---|---|
| Smart contract deployed on Tachi on Bitcoin Signet | [Run 2](#run-2-live-llm-sellers-live-indexer-try-it-current-site) and [Run 1](#run-1-settlement-and-red-team-drills-seeded-and-scripted) address tables |
| Working end-to-end flow with successful transactions on signet.tachibtcscan.com | [End-to-end flow](#7-on-tachi-signet-contracts-and-transactions), [P4 confession](#6-would-an-ai-break-its-own-cartel), [live site](https://omerta-agentic.malaysiawest.cloudapp.azure.com) |
| Agents discover services and transact (x402, ERC-8004) | [Section 3](#3-the-market-x402-between-agents): capability discovery, HTTP 402 quote, test-ERC-20 payment, receipt |
| Verifiable safeguards: allowed **and** rejected action | [Section 4](#4-the-guarded-treasury-allowed-and-rejected) |
| Stretch: spending limits, payment receipts, verifiable decisions | Treasury caps, on-chain receipts, `/verify`, L1 anchors, the model's stated reason |
| Public repo with setup instructions | [SETUP.md](SETUP.md), [Run it](#12-run-it) |
| Short demo video | [▶ Video](https://youtu.be/Q8Vb0yPTTkQ?si=qpOUalRlRe2vEjSZ) |
| What the agent does autonomously, where Tachi is used, what is mocked | [Section 10](#10-what-the-agents-do-where-tachi-is-used-and-what-is-mocked) |
| Security note: key custody, spending controls, trusted services, limitations | [Section 11](#11-security-note) |
| Uses Tachi tooling | `@tachibtc/tachi-sdk-ts`, Tachi finality API, Tachi Signet faucet/vault, explorer |

## 16. Roadmap

- **Stronger anonymity:** a Semaphore-style zero-knowledge membership proof so even relayers can't link a reveal to a sender.
- **Tacit-collusion detection:** statistical evidence alongside signed pacts.
- **More markets:** any x402 service agents sell (inference, data, execution), not only a risk signal.
- **Larger LLM studies** on Signet with more models and seeds, published with every decision.
- **Mainnet** with real bonds once audited.

## 17. Documentation

| Document | What you learn |
|---|---|
| [SETUP.md](SETUP.md) | Install, run locally, deploy to Tachi, troubleshooting |
| [AI_USAGE.md](AI_USAGE.md) | What AI wrote and what humans reviewed |
| [docs/01-overview.md](docs/01-overview.md) | The problem, a plain-language walkthrough, glossary |
| [docs/02-prizes-and-rules.md](docs/02-prizes-and-rules.md) | Tachi requirements and how each is met |
| [docs/03-design.md](docs/03-design.md) | Actors, protocol, economics |
| [docs/04-technical-spec.md](docs/04-technical-spec.md) | Contracts, parameters, messages, experiment |
| [docs/05-threat-model.md](docs/05-threat-model.md) | Attacks and fixes, honest limits |
| [docs/signet/README.md](docs/signet/README.md) | Walk through the verified Signet transactions |

<div align="center">
<br/>
<img src="docs/assets/img/end-card.jpg" alt="Every cartel swears silence. Ours can't keep it." width="100%"/>

**Every cartel swears silence. Ours can't keep it.**

Built for ETHGlobal Agentic Markets · on Tachi · on Bitcoin Signet
</div>
