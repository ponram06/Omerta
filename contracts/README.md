# Omertà contracts

Foundry project. Solidity 0.8.24, EVM version `cancun` (Tachi SatVM).

```
forge build
forge test -vv
forge test --gas-report
```

Every external function must stay under Tachi's 1,000,000 gas per transaction cap.
Libraries were installed with `forge install --no-git` (no submodules).
