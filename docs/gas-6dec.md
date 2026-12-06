# The worst-case confession gas under Foundry 1.8.4 (6 Dec)

`test_gas_worstCaseReveal_5members_4receipts` measures 915k under Foundry 1.8.4 against the test's own 900k margin
(it measured 882k under 1.5.1). This note settles whether the contracts got more expensive. They did not.

## 1. The deployed bytecode is what 1.8.4 compiles
The site deploys with the creation bytecode committed in `packages/core/src/artifacts.ts` (generated on 5 Dec, before
the Foundry upgrade). A fresh `forge build` under 1.8.4 gives the same bytecode for all 19 deployable units, ignoring
the trailing metadata hash. Same compiler (solc 0.8.24, `evm_version = cancun`), same code. So the 33k difference
comes from how the test EVM counts gas, not from the contracts.

## 2. Foundry overstates what Tachi charges
The Run 1 confession on Tachi Signet (`ed471f55…`, 3 members x 2 receipts) used **555,566 gas** for the whole
transaction (`tachi_evmReceipt`, read-only). The same shape measured under Foundry 1.8.4 with a temporary test (not
committed): 602,733 in the call + 9,452 calldata + 21,000 base = **633,185**. Foundry is about 14% above Tachi here.

| Confession | Foundry 1.8.4, whole tx | Tachi Signet, measured |
|---|---|---|
| 3 members x 2 receipts (Run 1 shape) | 633,185 | 555,566 |
| 5 members x 4 receipts (worst case) | 950,060 (913,404 in the call + 15,656 calldata + 21,000) | not run |

Scaled by the same ratio, the worst case on Tachi would be about 834k. That is an estimate from one receipt, not a
measurement; state (cold vs warm storage) differs between runs.

## What to decide
- The contracts are fine to keep as deployed: even Foundry's conservative whole-transaction figure (950k) is under
  Tachi's 1,000,000 cap, and the measured Tachi cost of the real confession is lower still.
- The failing assertion is a test margin, not a contract limit. Options: pin Foundry 1.5.1 for `pnpm test:contracts`,
  or raise the test's margin to 950k with a comment pointing here. Either is a one-line change for the repo owner;
  no contract changes.
