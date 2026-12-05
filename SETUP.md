# Omertà: setup guide

> The contracts are already deployed on Tachi Signet. The addresses and transaction links are in the [README](README.md#on-tachi-signet-contracts-and-transactions). You only need Part B to make your own deployment.

This guide is for someone who has never seen the project. Part A runs everything on your own computer, with no accounts, no money and no wallet. Part B moves it to Tachi Signet (Bitcoin test network) and Vercel.

Everything was built and tested on Windows 11. The scripts are plain Node/TypeScript, so macOS and Linux should work too; that has not been tested.

---

## Part A: run it locally (about 15 minutes)

### A1. Install the prerequisites

| Tool | Version | Install | Check |
|---|---|---|---|
| Node.js | 20 or newer (built with 22) | https://nodejs.org (LTS) | `node -v` |
| pnpm | 9 or newer | `npm install -g pnpm` | `pnpm -v` |
| Foundry (forge, anvil) | recent stable | https://book.getfoundry.sh/getting-started/installation (Windows: use the `foundryup` route from Git Bash or download the release binaries and add them to PATH) | `forge --version` and `anvil --version` |

`anvil` must be on your PATH: the scripts start it themselves.

### A2. Install the project

```
git clone https://github.com/ponram06/Omerta.git
cd Omerta
pnpm install
```

If pnpm asks to approve build scripts, the only one needed is `esbuild` (it is already approved in `pnpm-workspace.yaml`).

The Solidity libraries (OpenZeppelin, forge-std) are already inside `contracts/lib`, so there is nothing else to install.

### A3. Create `.env`

```
cp .env.example .env        (Windows PowerShell: Copy-Item .env.example .env)
```

For Part A you can leave every value empty. Local runs use Anvil's built-in test keys and the mock agent brain. **Never share `.env` or paste its contents anywhere.**

Optional: add free LLM keys (Google AI Studio for Gemini, Groq, OpenRouter) if you want the seller agents to think with real models. Every agent falls back to the mock brain if a key is missing, a call fails or a rate limit hits.

### A4. Check the build

```
pnpm test:contracts     # 81 Foundry tests, including gas-cap checks (every call and deploy under 1,000,000 gas)
pnpm typecheck          # TypeScript in every package
pnpm test               # core unit tests (EIP-712, keys, median, Merkle)
```

### A5. Run the demo

```
pnpm demo
```

This starts a fresh local chain (Anvil on port 8545), deploys every contract, starts two relayers, the back room, three seller servers and the indexer, and plays the whole story: calibration rounds, a rejected purchase, a cartel forming, a defection and punishment, an anonymous confession through two relayers, identical convictions, the payout, one buyer's refund and the bond burn. It then runs eight attack drills on a second deployment. It ends with `DEMO PASSED 38/38` (about one minute) and writes `data/demo/report.json`.

Flags: `pnpm demo -- --keep` leaves everything running afterwards (so the dashboard shows live data); `pnpm demo -- --llm` uses real LLM brains where keys exist.

Other local commands:

| Command | What it does |
|---|---|
| `pnpm local` | Start Anvil, deploy and fund everything, keep the chain running (Ctrl+C to stop). |
| `pnpm experiment` | The four-arm experiment (A, B, C1, C2), 3 seeds x 14 rounds, seeded and organic. About 10 to 15 minutes. Writes `data/experiments/results.md`. Flags: `--seeds 1`, `--rounds 10`, `--arms A,B`, `--llm`. |
| `pnpm test:gas` | Gas report per function. |
| `pnpm tachi:simulate` | Read-only: checks against the real Tachi node that every contract fits the 1M gas cap. Sends nothing. |
| `pnpm snapshot` | Bundles the latest run (`-- --network tachi` for Tachi) into the website, so a static deploy shows it. |
| `pnpm zip` | Makes `dist/omerta-handover.zip` without `.env`, `node_modules`, build output or `data/`. |

### A6. Open the dashboard

In a second terminal:

```
pnpm dashboard          # http://localhost:3000
```

The dashboard reads the indexer at `http://127.0.0.1:4400` (live while `pnpm demo -- --keep` runs). When the indexer is offline it shows the last results saved in `data/` (demo report, experiment table, indexer cache).

---

## Part B: Tachi Signet and Vercel

Tachi is an EVM that settles on Bitcoin Signet. Two facts shape everything here:

- **Gas is paid in sats from "spendable VTXOs"**, which you get by depositing Signet BTC into the Tachi (TAURUS) vault. Faucet BTC first lands in your wallet; it must be deposited before it can pay gas.
- **Every transaction is capped at 1,000,000 gas, deployments included.** The contracts are split into small "facets" so each fits (checked by `pnpm tachi:simulate`).

Only **three keys** ever pay gas: the deployer and the two relayers. Seller and buyer agents only sign; relayers submit their transactions.

Useful links:

| What | URL |
|---|---|
| Faucet (Signet) | https://faucet.tachibtc.com/signet |
| Vault (deposit BTC) | https://vault.tachibtc.com |
| Explorer | https://signet.tachibtcscan.com |
| RPC | https://rpc-signet.tachibtc.com |
| Support (Telegram) | https://t.me/+hyoDQk1mUxxjMTgy |

### B1. Wallet and faucet

1. Install the **Xverse** browser extension and create a wallet. In its settings, switch the network to **Signet**.
2. Go to https://faucet.tachibtc.com/signet. It asks you to **post on X (Twitter)** and paste the post link. You get up to 0.0005 BTC (50,000 sats) per X account per 24 hours.
3. Wait for the Signet transaction to confirm (blocks are about 10 minutes). Check the balance shows in Xverse.

### B2. Deposit into the TAURUS vault

1. Open https://vault.tachibtc.com and connect Xverse (allow pop-ups for the site).
2. Create the vault, then **deposit** about 40,000 sats. Keep about 10,000 sats in Xverse for Signet network fees.
3. Wait until the deposit shows as available in the vault (10 to 30 minutes is normal).

### B3. Generate the project keys

```
pnpm keys
```

This writes ten fresh keys into `.env` (deployer, 2 relayers, back room, 3 sellers, 2 buyers, treasury owner). It prints **only public data** for each: the EVM address, the x-only public key and the Signet taproot address (`tb1p...`). It never prints private keys. It will not overwrite existing keys unless you pass `--force`.

The keys are generated with an even y-coordinate on purpose: that makes the EVM address viem computes equal to the `msg.sender` Tachi derives from the Bitcoin key.

### B4. Fund the three gas keys

Send sats to the rows marked **needs sats**: `DEPLOYER`, `RELAYER1` and `RELAYER2`. Suggested split: about 20,000 sats to the deployer (about 45 deployment and setup transactions) and about 10,000 to each relayer.

How to send depends on the vault UI. Look for a send or transfer option that accepts the **x-only public key** or the **taproot address** printed by `pnpm keys`. If the vault UI cannot send to another key, two fallbacks:
- claim the faucet directly to each key's `tb1p...` address and deposit from there, or
- ask in the Tachi Telegram how to transfer VTXOs to another x-only key (the SDK supports VTXO transfers).

Then check, without sending anything:

```
pnpm tachi:check
```

It prints the block height and, for each gas key, its spendable sats. It ends with `READY` when all three are funded.

### B5. Deploy to Tachi

```
pnpm tachi:deploy -- --yes
```

Without `--yes` it refuses to run. It deploys every contract facet, wires them together, mints OMT test tokens, bonds and registers the sellers, and creates the buyer treasuries, all with the `.env` keys. It prints an explorer link for every contract and writes `data/deployments/tachi.json`.

Settings (optional, in `.env`):
- `TACHI_ROUND_SECONDS` (default 600): length of a market round. Tachi blocks are slow, so keep rounds long.
- `SELLER_HOST` (default 127.0.0.1): the host written into each seller's on-chain endpoint. Set it to a public host if buyers run elsewhere.

### B6. Run the live story

```
pnpm tachi:demo              # real LLM brains where keys exist
pnpm tachi:demo -- --mock    # mock brains only
```

This is a shortened story with real rounds and blocks (slow: plan on an hour or more with 10-minute rounds). It ends with a refund claim; after a 30-block challenge window, finish with the command it prints:

```
pnpm tachi:demo -- --withdraw <pactHash> <treasury>
```

On Tachi there is no `eth_getLogs`, so the scripts store the logs from each receipt in `data/tachi/logs.jsonl`, and the indexer reads that file. Run the indexer for the dashboard with `pnpm --filter @omerta/indexer start` (with `CHAIN=tachi` in `.env`).

### B7. Put the dashboard on Vercel

1. Create a Vercel project from the repo with **root directory `apps/dashboard`**. Vercel detects Next.js.
2. Optional: set `NEXT_PUBLIC_INDEXER_URL` to a public URL for your indexer (for example, a tunnel to port 4400) to show live data. Without it, the hosted site shows the bundled last run (`apps/dashboard/public/demo-snapshot.json`), which is enough for judges.
3. Deploy.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `anvil: command not found` / spawn ENOENT | Foundry is not on PATH. Re-open the terminal after installing, check `anvil --version`. |
| Port 8545 (or 4101-4103, 4200-4500, 4400) in use | Stop the other process (an old Anvil or demo). `ANVIL_PORT` and `INDEXER_PORT` in `.env` change the main ports. |
| `pnpm install` warns about ignored build scripts | Only `esbuild` is needed and it is pre-approved. Run `pnpm approve-builds` if asked. |
| Demo fails on a stale chain | `pnpm demo` starts its own fresh Anvil. If you started `anvil` by hand on 8545, stop it first. |
| Local runs use the wrong keys after `pnpm keys` | Local runs ignore `.env` keys unless `LOCAL_USE_ENV_KEYS=1`. Leave it unset. |
| LLM agents behave like the mock | A missing key, a failed call or a 429 rate limit switches that agent to the mock brain for 60 seconds. The decision log (`data/agents/*-decisions.jsonl`, dashboard "Agent decisions") shows which brain decided each round. |
| `tachi:check` shows 0 spendable sats | The BTC is still in Xverse or in the vault, not deposited to that key. See B2 and B4; wait for Signet confirmations. |
| `not enough spendable VTXOs` during deploy | The deployer ran dry. Fund it and re-run; already-deployed steps are not resumed, so a re-run deploys fresh. |
| A Tachi call fails with a gas error | Every unit is under 1M gas on Anvil and in `tachi:simulate`. Report the call and the explorer link in the Tachi Telegram. |
| Dashboard shows "no data" | Run `pnpm demo` once (it writes `data/`), or keep the indexer running with `pnpm demo -- --keep`. |
