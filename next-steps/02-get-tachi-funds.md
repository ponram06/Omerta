# Step 2: get Tachi Signet funds and fund the gas keys

**Goal:** the three keys that pay gas (DEPLOYER, RELAYER1 and RELAYER2) hold spendable sats on Tachi, and `pnpm tachi:check` prints `READY`.

**Time:** 1-2 hours, mostly waiting for Signet blocks (about 10 minutes each). **Start this first.**

**Needs:** a desktop browser (Chrome, Brave or Edge), an X (Twitter) account, and the project set up as in `SETUP.md` Part A.

---

## How gas works on Tachi (read this once)

- Tachi is an EVM that settles on **Bitcoin Signet** (a Bitcoin test network; its coins have no value).
- Gas is paid in **sats**, taken from **spendable VTXOs**: Tachi's units of BTC owned by a public key. You get VTXOs by **depositing** Signet BTC into the Tachi (TAURUS) **vault**.
- Faucet BTC first lands in your normal Signet wallet. It can't pay gas until it is deposited.
- Every transaction, deployments included, is capped at **1,000,000 gas**. Our contracts are split into small facets so each fits; `pnpm tachi:simulate` already confirmed this against the real node.
- **Only three keys ever pay gas:** the deployer and the two relayers. Seller and buyer agents only sign messages; relayers submit their transactions. So agent keys need **no** funds.

| Link | Use |
|---|---|
| https://faucet.tachibtc.com/signet | Free Signet BTC |
| https://vault.tachibtc.com | Deposit BTC into Tachi |
| https://signet.tachibtcscan.com | Explorer (check balances and transactions) |
| https://t.me/+hyoDQk1mUxxjMTgy | Tachi Telegram (support) |

**Budget:** about 45 transactions for the deployment plus a few dozen for the live story. Plan **40,000 sats** in the vault: about 20,000 for the deployer and 10,000 for each relayer. Keep about 10,000 extra in the wallet for Signet network fees.

---

## A. Wallet

1. Install the **Xverse** browser extension from https://www.xverse.app (use the official site only).
2. Create a new wallet. Write the seed phrase on paper. This is a test wallet: **never** reuse a seed phrase that holds real funds.
3. In Xverse, open **Settings > Network** and switch to **Signet**.
4. Copy your Signet **Taproot (Ordinals) address**. It starts with `tb1p`.

## B. Faucet

1. Open https://faucet.tachibtc.com/signet.
2. It asks you to **post on X**. Make the post it suggests, then copy the post's link.
3. Paste the post link and your `tb1p...` address, then submit. You get up to **0.0005 BTC (50,000 sats)** per X account every 24 hours.
4. Wait for the Signet confirmation (often 10-20 minutes). The balance appears in Xverse.

If you need more than 50,000 sats, a teammate can repeat this with their own X account and send you the BTC.

## C. Deposit into the TAURUS vault

1. Open https://vault.tachibtc.com and connect Xverse. Allow pop-ups for the site.
2. Create your vault if asked, then **deposit about 40,000 sats**. Keep about 10,000 in Xverse for network fees.
3. Approve the transaction in Xverse.
4. Wait until the vault shows the deposit as **available** or **spendable**. 10-30 minutes is normal, because the deposit needs Signet confirmations.

## D. Generate the project keys

In the project folder:

```
pnpm keys
```

This writes **ten fresh keys** into `.env` (deployer, 2 relayers, back room, 3 sellers, 2 buyers, treasury owner) and prints a table of **public data only**:

```
role | EVM address (msg.sender) | x-only pubkey | taproot (signet) | gas
DEPLOYER | 0x... | 64 hex chars | tb1p... | needs sats
RELAYER1 | 0x... | ...          | tb1p... | needs sats
RELAYER2 | 0x... | ...          | tb1p... | needs sats
SELLER1  | 0x... | ...          | tb1p... | signs only
...
```

- It never prints private keys. It won't overwrite existing keys unless you pass `--force`, and you shouldn't: re-generating keys after funding them strands the sats.
- **Back up `.env`** somewhere private, such as a password manager. Losing it means losing the deployer, and with it control of the deployment.
- Save the table (it's public), for example as `keys-public.txt`, which is git-ignored. You need the x-only pubkeys and `tb1p` addresses next.
- The keys are generated with an even y-coordinate on purpose, so the EVM address viem computes equals the `msg.sender` Tachi derives from the Bitcoin key.

## E. Fund the three gas keys

Send sats from your vault balance to the rows marked **needs sats**:

| Key | Suggested amount |
|---|---|
| DEPLOYER | 20,000 sats |
| RELAYER1 | 10,000 sats |
| RELAYER2 | 10,000 sats |

**This is the one step we could not test in advance**, because it depends on the vault UI. Try these in order:

1. **Vault UI transfer.** In the vault, look for **Send**, **Transfer** or **Withdraw to Tachi address**. Paste the key's **x-only pubkey** (64 hex characters) or its **`tb1p...` taproot address** from the `pnpm keys` table.
2. **Faucet straight to the key.** Claim the faucet (step B) to the key's own `tb1p...` address. Then ask in the Tachi Telegram how to deposit from an address you hold only as a raw private key.
3. **Fund one key, split on-chain.** If only the deployer can be funded, that's enough to start. Every Tachi transaction can pay its change to any public key: the SDK's `outputs: [{ owner: <xonly pubkey>, amount }]`. A short script can have the deployer's first transaction pay about 10,000 sats each to the RELAYER1 and RELAYER2 pubkeys. Ask a developer (or Claude) to add it in `apps/orchestrator/src` next to `tachi-check.ts`, and test it with one small transfer first.
4. **Ask Tachi directly.** Post in the Telegram:
   > "Building on Tachi Signet for ETHGlobal. I have sats deposited in the vault from Xverse. How do I send spendable VTXOs to another x-only pubkey (a deploy key generated in code)? The key's taproot address is tb1p..."

   (Post only public addresses and pubkeys, **never** a private key.)

## F. Check, without sending anything

```
pnpm tachi:check
```

It prints the Tachi block height, then one line per gas key with its spendable sats, and ends with `READY` when all three are funded:

```
DEPLOYER  0x...  spendable 20000 sats in 1 VTXO(s), nonce 0
RELAYER1  0x...  spendable 10000 sats in 1 VTXO(s), nonce 0
RELAYER2  0x...  spendable 10000 sats in 1 VTXO(s), nonce 0
no Tachi deployment yet (pnpm tachi:deploy)

READY: gas keys funded.
```

A key marked `<- fund this key` still has 0 spendable sats. Either its deposit hasn't confirmed yet, or the sats are still in Xverse or the vault rather than with that key.

You can also look up each key's `tb1p...` address or pubkey on https://signet.tachibtcscan.com.

---

## Troubleshooting

| Problem | What to do |
|---|---|
| Faucet rejects the X post | The post must be public and match the requested text. Try again after 24 hours, or use a teammate's X account. |
| Xverse shows 0 after an hour | Check the `tb1p` address on a Signet explorer such as https://mempool.space/signet. If the transaction is there but unconfirmed, wait. |
| Vault deposit stuck at "pending" | Signet blocks can be slow. Wait 30 minutes, then ask in the Telegram with the transaction ID. |
| `tachi:check` errors on a key | Check that `.env` has `TACHI_RPC_URL=https://rpc-signet.tachibtc.com` and that `pnpm keys` ran in this folder. |
| You lost `.env` after funding | The sats on those keys are stuck. Generate new keys with `pnpm keys -- --force` and fund again. Back up `.env` this time. |

---

## Done when

- [ ] `pnpm tachi:check` ends with `READY: gas keys funded.`
- [ ] `.env` is backed up privately.
- [ ] The public key table is saved (needed for the README and for support questions).
