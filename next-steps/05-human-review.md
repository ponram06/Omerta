# Step 5: human review of the AI-written code

**Goal:** a person on the team has read and understood the code where money moves, fixed or flagged anything wrong, and recorded the review in `AI_USAGE.md`.

**Time:** 3-4 hours. Do it while step 2 or 3 waits on Signet.

---

## Why this step exists

Almost all the code was written by an AI coding agent from design documents the team wrote. The tests were written by the same agent, so they can share its blind spots: they show the code does what the agent *understood*, not that it understood correctly.

ETHGlobal's AI rules: *"AI must assist, not build the whole thing; without meaningful human work, the entry can lose partner and finalist eligibility."* A real review, with findings and fixes committed under your name, is meaningful human work. It also protects the demo: these are the functions judges ask about.

## How to review (applies to every item)

1. Read the file next to the spec: `docs/04-technical-spec.md` (exact rules) and `docs/05-threat-model.md` (the attacks each rule stops).
2. For each check below, find the line that enforces it. If you can't find it, that's a finding.
3. Try to break it with a test. Copy an existing test in `contracts/test/` and change one input:
   ```
   cd contracts
   forge test --match-test <name> -vvv
   ```
4. Write down each finding (file, line, what's wrong, severity) in a `REVIEW.md` at the repo root.
5. Fix the real problems in small commits under your name. Run `pnpm test:contracts`, `pnpm abis` (after any contract change, to regenerate `packages/core/src/artifacts.ts`) and `pnpm demo` after each fix.

Useful references: `PROGRESS.md` has the 26 design decisions (D1-D26) the agent made during the build; each is a judgement call to confirm or reverse.

---

## The review list (most important first)

### 1. The court: `contracts/src/OmertaCourt.sol` (five facets)

The file holds `OmertaCourt` (`reveal`), `CourtJudge` (`judge`), `CourtAdmin` (`claimPayout`, `repudiate`, `flagTreasury`, `sweepExpired`), `CourtRefunds` (`claimRefund`, `withdrawRefund`) and `CourtViews` (`commit` and reads). This is where bonds are slashed and money is paid.

Check:
- [ ] **Commitment age.** A reveal needs a commitment made **1-20 blocks** earlier, matching `commitmentOf(pactHash, payout, salt)`. Same block: rejected. More than 20 blocks old: rejected.
- [ ] **First valid reveal wins.** A second reveal of the same pact can't settle it again or pay twice.
- [ ] **Signatures.** Every member listed in the pact must have signed the EIP-712 pact digest (`Sig.sol`). A pact with one forged or missing signature convicts no one.
- [ ] **Harm test.** The floor is at least **1.05×** the reference price. A pact at the fair price convicts no one.
- [ ] **Corroboration.** A member is convicted only with **2 or more** on-chain sale receipts at or above the floor, inside the pact's rounds. Receipts can't be reused across members or cases.
- [ ] **Repudiation.** A member who repudiated **before** any floor sale isn't convicted. Any floor sale voids the repudiation.
- [ ] **Identical public state.** Every convicted member gets the same event, the same slash rule and the same registry status. Nothing in events or storage marks the confessor.
- [ ] **Payout.** Only to the address bound in the commitment; ρ = 75% (decaying to a floor of 55% after an alarm) of the slashed total, minus the relayer tip. Pull-based within **30 days**; `sweepExpired` sends unclaimed money to the reserve, **not** back to the cartel.
- [ ] **Refunds.** `claimRefund` only during the **30-block** challenge window; only real receipts from cartel rounds; each receipt counted once. Flagged treasuries (traced to a convicted member through `flagTreasury`) are excluded. `withdrawRefund` pays pro rata, once.
- [ ] **Re-entrancy and ordering.** State is updated before token transfers.

### 2. Facet plumbing: `contracts/src/lib/Extendable.sol`

Contracts are split into chains of small facets to fit Tachi's 1M gas cap (PROGRESS D14). This pattern is unusual, so check it carefully.

- [ ] Every facet in a chain inherits the **same** base contract, so storage layouts match exactly. Adding a state variable to one facet but not the base would corrupt storage.
- [ ] `init()` can run **once**, by the deployer only.
- [ ] Functions marked `onlySelf` (internal steps between facets) can't be called from outside.
- [ ] Unknown function selectors fall through the chain and finally revert. They must never hit a facet that does something unintended.

### 3. Signatures: `contracts/src/lib/Sig.sol`

A compact ECDSA recovery written to save code size (it replaces OpenZeppelin's `ECDSA`).

- [ ] Rejects signatures that aren't exactly 65 bytes.
- [ ] Enforces **low-s** (the upper half of the curve order is rejected), so signatures can't be malleated.
- [ ] `v` is 27 or 28; a recovered `address(0)` is rejected.
- [ ] Compare against OpenZeppelin's `ECDSA.tryRecover` in `contracts/lib/openzeppelin-contracts`.

### 4. The market: `contracts/src/OmertaMarket.sol` (facet chain `MarketBook → MarketRounds → MarketViews`)

- [ ] Reference price = median of per-buyer medians, counting only treasuries **older than 3 rounds**, moving at most **±5%** per round.
- [ ] Alarm after **2 hot rounds** above **1.25×** the reference; it clears after 2 cool rounds.
- [ ] Creep alarm at **1.15×** the 20-round low.
- [ ] ρ decays by 5 points a round after an alarm, with a floor of 55%.
- [ ] Quotes are EIP-712 signed by the seller and can't be replayed (nonce or expiry).
- [ ] `closeRound` stays under 1M gas with 16 buyers and 5 sellers (the tests assert 461k).

### 5. Buyer guardrails: `contracts/src/TreasuryFactory.sol` (`BuyerTreasury`, an EIP-1167 clone)

- [ ] Spending caps (per purchase and daily) are enforced. Breaking one emits `Rejected`, not a revert, so the rejection is visible on-chain.
- [ ] Quotes above the alarm band are rejected while the alarm is on.
- [ ] Only the owner and agent can spend; the clone can't be re-initialised.

### 6. The Tachi adapter: `packages/core/src/chain.ts` (`TachiReader`, `TachiSender`)

Never executed with a transaction (see step 3). Review it **before** the first deploy:

- [ ] Signs with the nonce from `getEvmNonce` (not `next_nonce`).
- [ ] Inputs cover outputs plus `maxGasFeeSats`; the change goes back to the sender's own pubkey.
- [ ] Checks the receipt `status` (status 0 is still charged) and throws on failure.
- [ ] Logs are appended to `data/tachi/logs.jsonl` once per receipt.

### 7. Key handling: `apps/orchestrator/src/keys.ts`

- [ ] Prints only public data (address, x-only key, taproot address). Search for any `console.log` of `pk` or private values.
- [ ] Doesn't overwrite existing keys without `--force`.
- [ ] Generates even-y keys (so `msg.sender` matches Tachi's derived address).

### 8. LLM prompts and parsing: `apps/orchestrator/src/brains.ts` and `session.ts`

- [ ] The prompt doesn't instruct agents to collude or to confess. They must choose. Otherwise "LLMs formed a cartel" would be staged.
- [ ] LLM output is parsed defensively; bad JSON falls back to the mock and is logged as `mock-fallback`.
- [ ] Every LLM tool argument is validated and clamped in `act()` before use.

### 9. Every number you will quote

- [ ] Regenerate them yourself: `pnpm test:contracts` (81 tests), `pnpm demo` (38/38), `pnpm experiment`, `pnpm test:gas`.
- [ ] Check the README, the website (`apps/dashboard/app/page.tsx`, `protocol/page.tsx`) and the video script against your runs.

---

## Record the review

Add a section to `AI_USAGE.md`:

```markdown
## Human review (5-6 Dec 2026)
| Area | Reviewer | Result | Commits |
|---|---|---|---|
| OmertaCourt (5 facets) | <name> | 2 findings, fixed | <commit links> |
| Extendable / facets | <name> | no issues found | - |
| ... | | | |
Findings and fixes are listed in REVIEW.md.
```

Commit `REVIEW.md`, the fixes and the `AI_USAGE.md` update.

---

## Done when

- [ ] Items 1-3 (court, facets, signatures) are reviewed in full. These are not optional.
- [ ] Items 4-9 are reviewed, or explicitly listed as "not reviewed" in `AI_USAGE.md`.
- [ ] `REVIEW.md` exists; fixes are committed; `pnpm test:contracts` and `pnpm demo` still pass.
