# Omertà: Build plan

Part 6 of 9 in the Omertà documentation. Start at the project's `README.md` if you're new.

## Build plan (72 hours, v2)

H0 = Thu 3 Dec 22:30 IST. Submit by Sun 6 Dec 20:30 IST, leaving a 2-hour buffer. The first ALLOWED and REJECTED transactions on Tachi must exist by H20.

| Hours | Work | Exit check |
|---|---|---|
| H0-H3 | Repo, SPEC.md, AI_USAGE.md. Tachi spike: deploy through Remix and the SDK; check `ecrecover = msg.sender`; gas of 5 `ecrecover`s plus a 10-receipt loop plus a 16-buyer median; a forwarded call from an unfunded key | Contract on the explorer; addresses match; gas well under 1M |
| H3-H16 | OMT, AgentRegistry, OmertaBond (revenue-scaled), OmertaMarket (median reference, rate cap, 1.25x alarm), TreasuryFactory and BuyerTreasury (funding log), OmertaCourt (commit, reveal, first-reveal-wins, repudiation voiding, 1.05x harm test, convict-all, refunds with the 3-hop trace and caps, flags), OMT `firstFunder`, the creep alarm, RelayForwarder, CartelPact, RetaliatingCartel; Foundry tests and invariants | 45+ tests green |
| H16-H22 | Deploy; one seller x402 server; one buyer through its treasury; two relayers | First ALLOWED and REJECTED tx links |
| H22-H36 | Three seller agents on three vendors; back room with root anchoring; pact, enforce, repudiate and confess tools; the full lifecycle on Signet (sleep in between) | Cartel, enforce, commit, reveal, convict-all and payout on Signet |
| H36-H44 | Caching indexer; dashboard on Vercel (live link) | Live, non-localhost link |
| H44-H54 | Four-arm sweep on local Anvil plus 2-3 Signet runs; wash-refund, framing, relayer-theft and repudiate-then-collude drills; results tables | Results filled, local runs labelled |
| H54 | Feature freeze | -- |
| H54-H68 | README (setup, architecture, prior work, economics table, limits, every explorer link), video in your own voice | Video uploaded |
| H70 | Submit; check every link logged out | Submitted |

### Fallbacks

| When | If | Then |
|---|---|---|
| H3 | Recovered address doesn't match `msg.sender` | Try the tweaked and untweaked keys; otherwise register each agent's signing address in AgentRegistry and bind it with one on-chain call |
| H3 | Forwarding from unfunded keys fails | The confessor funds a fresh key from the faucet; disclose that the funding link is a privacy limit on testnet |
| H3 | Gas too high | Pacts of at most 3 members; 2 receipts per accused; median over 8 buyers |
| H3 | SDK signing is painful | Remix on Tachi and the Tachi MCP server while fixing the SDK path |
| H22 | No ALLOWED and REJECTED pair on-chain | Stop features; fix contracts first |
| H36 | Agents never form, enforce or confess | Labelled seeded drills; report organic and seeded rates separately |
| H40 | x402 verification too slow | Keep the 402 response and quote; verify payment by polling the indexer |

**Cut list, in order:**

1. ENS leg
2. JobEscrow
3. Back-room Merkle anchoring (keep signed messages)
4. Arms C1 and C2 as full sweeps (keep one live run of each)
5. Refund challenge window (keep the funding-trace exclusion)

**Never cut:** commit-reveal with first reveal wins, two relayers, convict-all with private payout, the 1.05x harm test, repudiation voiding, the rate-capped median reference, the 1.25x alarm and the creep alarm, ALLOWED and REJECTED treasury transactions, measured results, and the honesty section.

## Day-1 task checklist

- [ ] Create the public GitHub repo `omerta`; first commit: README skeleton, AI_USAGE.md, docs/
- [ ] Tachi Signet faucet and keys for: deployer, 3 sellers, 2+ buyers, 2 relayers; `.env.example` committed, keys never
- [ ] H0-H3 Tachi spike: `ecrecover == msg.sender` (tweaked vs untweaked key); gas for 5 ecrecovers + a 10-receipt loop + a 16-buyer median under 1M; a forwarded call from an unfunded key
- [ ] Contracts lead: OMT, Registry and Bond, then Market (median reference, alarm), with tests
- [ ] Agents lead: one seller x402 server answering 402 with a signed quote; one buyer paying through its treasury
- [ ] Results lead: indexer and dashboard skeleton on Vercel
- [ ] End of day 1: first ALLOWED and REJECTED purchase with explorer links


---

**Next:** [Setup, stack and accounts](07-setup.md)
