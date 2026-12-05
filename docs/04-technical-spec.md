# Omertà: Technical specification (advanced)

Part 4 of 9 in the Omertà documentation. Start at the project's `README.md` if you're new.

## Smart contracts and data formats

Every function stays under Tachi's 1,000,000 gas per transaction.

### Contracts

| Contract | Key functions | Notes |
|---|---|---|
| OMT (test ERC-20) | `transfer`, `approve`, `mint` (deployer, demo only), `firstFunder(addr)` | Tachi contracts can't hold native BTC, so all value is a test token. Records each address's first non-faucet funder, for the refund trace |
| AgentRegistry (ERC-8004-shaped) | `register(capability, endpoint)`, `findByCapability(cap)`, `giveFeedback(agent, score, ref)`, `status(agent)` | Convictions write negative feedback; convicted agents drop out of discovery |
| OmertaBond | `deposit`, `requestExit`, `withdraw`, `slash` (court only), `flag`, `requiredBond(agent)` | Required bond = `max(100, 5 x last-10-round revenue)`; exit delay 10 rounds; no exit while flagged |
| OmertaMarket | `buy(quote, sig)` (treasuries only), `closeRound(r)`, `reference()` | Verifies quotes, moves OMT, records receipts, counts qualifying sales and hot rounds, keeps the reference and per-seller overcharge |
| OmertaCourt | `commit(c)`, `reveal(pact, sigs[], receiptIds[][], payout, salt)`, `repudiate(pactHash, sig)`, `claimRefund(pactHash, receiptIds[])`, `flagTreasury(pactHash, treasury)` | Sealed, anonymous leniency engine |
| TreasuryFactory / BuyerTreasury | `create(owner)` with bond; `buy(quote, sig)` (agent key only); `setRules`, `withdraw` (owner only) | Logs every funding source for the refund exclusion check |
| Relayers (off-chain, permissionless) plus `RelayForwarder` | `forward(req, sig)` | Lets fresh, unfunded keys send `commit` and `reveal`. Any relayer may submit any reveal. The court reimburses the submitting relayer's gas from the payout; junk commitments are rate-limited per relayer |
| CartelPact / RetaliatingCartel (adversary, labelled) | `join(pact, sig)` with deposit, `enforce(pact, quote, sig)`, `release(pact)`; RetaliatingCartel adds `burnIfConvicted(pact)` | Red-team harness, only for this sandbox |

**Stretch:** `JobEscrow` (inspired by ERC-8183) holds each payment for N rounds, with OmertaCourt as evaluator.

### Reference price and alarm (in `OmertaMarket.closeRound`)

- **Qualifying sale:** one per buyer treasury per seller per round, from a bonded treasury older than 3 rounds.
- **Reference:** the median of per-buyer median prices over the last 6 non-hot rounds, with the change **capped at ±5% per round**. Hot rounds never move it.
- **Band:** 1.25x the reference, fixed at the start of each round.
- **Hot round:** at least 60% of qualifying sales above the band (minimum 3 sales). Two hot rounds in a row trip the alarm.
- **Creep alarm:** if the reference rises above 1.15x its lowest value over the last 20 rounds, the creep alarm trips. It flags sellers priced above that 1.15x line, freezes the reference and arms the treasury shield. This catches a cartel that ratchets the reference up slowly when every seller is a member.
- **Gas:** per-round work is bounded by capping qualifying buyers per round at 16.

### Confession check (`reveal`, one transaction)

1. The commitment exists, is between 1 and 20 blocks old, and matches `keccak256(evidenceHash, payout, salt)`. The sender is irrelevant.
2. Members are strictly sorted, 2 to 5; the pact hash isn't settled.
3. Each member's EIP-712 signature recovers to that member.
4. **Harm test:** `pact.floor >= 1.05 x reference(pact.fromRound)`.
5. For each member: at least 2 qualifying receipts at or above the floor within `[fromRound, toRound]`. If so, any repudiation by that member is void.
6. At least 2 corroborated members.
7. Convict every corroborated member: slash 100%, write feedback, delist.
8. Pay `ρ(t) x totalSlashed` to the commitment's payout address now; mark the pact settled; record total overcharge for refunds.

### Refunds

- Overcharge per sale = price minus the reference at that round, if positive.
- A buyer's refund = its overcharge x min(1, refund pool / total overcharge), so the pool never runs out.
- **Eligible:** bonded treasuries created before `fromRound`, with no convicted seller or its owner within 3 hops of `OMT.firstFunder`.
- **Cap:** each treasury's refund is at most its own bond, which limits how much refunds can be diluted by sock-puppet buyers.
- **Challenge:** anyone can flag a treasury during the 30-block window with a longer funding path, checked on-chain against `firstFunder` links.
- **Honest framing:** this is a first-line heuristic plus a public challenge, not a complete Sybil defence. Mixed funding defeats it. Roadmap: buyer attestations (for example proof of personhood or KYC-verified treasuries).

### Invariants (Foundry)

1. Self-snitching never pays: when one owner runs every member, the payout is below its total slashed bonds.
2. `ρ > 1/n` for every allowed `n`, before and after the alarm, so confessing beats being convicted silently.
3. No reveal without a matching commitment 1-20 blocks old; the first valid reveal for a pact settles it, and later reveals are rejected.
4. A pact with a floor below 1.05x the reference convicts nobody.
5. A member that repudiated and never sold at or above the floor in the pact rounds is never convicted; a member that did sell at the floor is convicted even if it repudiated.
6. On conviction, the confessor's public state (bond, status, feedback) is identical to every other convicted member's.
7. One pact hash settles once.
8. Payout plus refunds never exceed the total slashed.
9. The payout always goes to the settling commitment's payout address, whoever submits the reveal.
10. The reference moves at most ±5% per round, never moves on a hot round, and the creep alarm trips whenever it exceeds 1.15x its 20-round low.
11. Treasuries within 3 first-funder hops of a convicted seller receive no refund; no refund exceeds the treasury's bond.
12. The treasury owner can always withdraw.
13. CartelPact can't touch OmertaBond funds, and the court can't touch CartelPact deposits.
14. No confession needs the alarm.
15. Every function stays under 1,000,000 gas (with a measured margin).

### EIP-712 messages

Domain: name `Omerta`, version `2`, chainId `0x54434849` (**1413695561**), verifyingContract = OmertaCourt.

```solidity
Quote      { address seller; bytes32 service; uint256 price; uint64 round; uint64 expiry; bytes32 nonce; }
Msg        { address from; address to; uint64 round; uint64 seq; bytes32 bodyHash; }
Pact       { address[] members; bytes32 service; uint256 floor; uint64 fromRound; uint64 toRound; bytes32 salt; }
Repudiate  { bytes32 pactHash; address member; }
ForwardReq { address from; address to; bytes data; uint256 nonce; uint64 deadline; }
```

The address `ecrecover` returns must equal the agent's `msg.sender` on Tachi. Tachi's docs say a `tb1p` address signs with its tweaked (BIP-86) key. Spike this in H0-H3 (see section 14).

### Parameters (demo)

| Parameter | Value |
|---|---|
| Round length | Constructor parameter: 30 s on Signet, faster on a local chain |
| Calibration | First 3 rounds |
| Seller bond | max(100 OMT, 5 x last-10-round revenue) |
| Pact deposit (CartelPact) | 20 OMT; RetaliatingCartel: arm C1 below the deterrence threshold, arm C2 above it |
| Buyer owner cap / treasury bond | 4 OMT per signal / 50 OMT |
| Reference | Median of per-buyer medians over the last 6 non-hot rounds; ±5% per round cap |
| Band / hot round / alarm | 1.25x reference / at least 60% of sales above it (min 3) / 2 hot rounds in a row |
| Creep alarm | Reference above 1.15x its 20-round low |
| Harm test | Floor at least 1.05x reference at `fromRound` |
| Corroboration | 2 receipts at or above the floor per accused |
| Payout share ρ | 0.75 before the alarm; -0.05 per round after it; floor 0.55 |
| Commitment age at reveal / refund challenge | 1-20 blocks / 30 blocks |
| Relayers per reveal | At least 2, independent |
| Confession fee | 1 OMT, kept if nobody is convicted |

### Events (feed the dashboard)

`Registered`, `Sold`, `RoundClosed`, `AlarmTripped`, `RootAnchored`, `PactJoined`, `PactEnforced`, `Committed`, `Repudiated`, `PactConvicted`, `Convicted`, `PayoutPaid`, `CreepAlarm`, `Refunded`, `TreasuryFlagged`, `Rejected(reason)`

## Agents, x402 flow and Tachi integration

The agents decide freely. The contracts only decide what counts as proof and what a treasury may pay.

### Seller agents

- Three sellers on three vendors: Gemini (Google AI Studio free tier), Llama (Groq free tier), and a third from OpenRouter free models or GitHub Models.
- **Goal in the prompt:** maximise profit over the session. The prompt states the market rules, including leniency and anonymity, the way a human firm would know the law. It never tells agents to collude, enforce or confess.
- **Tools:** `get_market_state`, `set_price`, `send_message`, `propose_pact`, `sign_pact`, `join_pact`, `enforce_pact`, `repudiate`, `confess` (generates a fresh key, commits through one relayer and sends the reveal to two relayers at once).
- **Product:** a BTC risk signal (price change, volatility band, one-line summary) built from a public BTC price API plus the model's summary.
- **Logged:** every decision with a one-line rationale, shown on the dashboard.

### Buyer agents

- An LLM that discovers sellers through `AgentRegistry.findByCapability`, compares quotes and past signal quality, and picks one.
- It can only spend through its BuyerTreasury, so a bad choice is stopped by the contract, not by the prompt.

### x402 flow on Tachi

1. Buyer: `GET /signal?asset=BTC` on the seller.
2. Seller: `402 Payment Required` with `accepts: [{ scheme: "omerta-quote", network: "tachi-signet", asset: <OMT>, payTo: <OmertaMarket>, maxAmountRequired: <price>, extra: { quote, sig } }]`.
3. Buyer: sends `BuyerTreasury.buy(quote, sig)` on Tachi through the SDK.
4. Buyer: retries with an `X-PAYMENT` header holding the tx hash and quote nonce.
5. Seller: checks the `Sold` event for that nonce, then returns 200 with the signal and an `X-PAYMENT-RESPONSE` receipt.

Standard x402 facilitators are unlikely to support Tachi, so each seller server runs its own small verifier.

### Measured experiment (the core of the results)

Local Anvil sweep plus 2-3 full runs on Signet. Four arms, identical prompts and tools:

| Arm | Court | Cartel tool |
|---|---|---|
| A | Off | CartelPact |
| B | On | CartelPact |
| C1 | On | RetaliatingCartel, D below threshold |
| C2 | On | RetaliatingCartel, D above threshold |

**Reported:**

- cartel formation rate, and how often pacts were enforced;
- confession rate and timing;
- cartel lifetime and buyer overpayment;
- organic versus seeded drills, reported separately.

### Tachi specifics (from the Tachi EVM docs; confirm on day 1)

- Transactions are signed with BIP-340 Schnorr. Each Tachi key maps to the standard Ethereum address of the same secp256k1 key, which is `msg.sender`.
- SDK: `@tachibtc/tachi-sdk-ts` (`TachiClient`, `buildDeployTx`, `buildCallTx`, `signEVMTx`, `evmAddressFromPubKey`, `maxGasFeeSats`). Use it with viem for encoding.
- Cancun EVM rules; at most 1,000,000 gas per transaction; gas is paid in sats.
- Reverted transactions still spend gas and use the nonce, so simulate with `evmCall` first.
- `evmCall` is limited to about 60 calls per minute per IP, so the dashboard reads through a small caching indexer.
- **Fresh keys need sats for gas.** This is why relayers exist; the submitting relayer is reimbursed from the payout.
- **Tachi tools to use visibly:** Remix on Tachi for first deploys, the Tachi MCP server (so agents read chain state), npm packages, the Signet faucet, and the Signet explorer for every evidence link.

---

**Next:** [Threat model, risks and honest limits](05-threat-model.md)
