import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  type Address,
  type Hex,
  type PublicClient,
  type WalletClient,
  createPublicClient,
  createWalletClient,
  defineChain,
  encodeDeployData,
  http,
  toFunctionSelector,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { dataDir } from "./paths.js";
import { schnorrSign, xOnlyPubKey } from "./keys.js";

/** Tachi's per-transaction gas cap. Local sends refuse to exceed it too. */
export const TACHI_GAS_CAP = 1_000_000n;

export interface RawLog {
  address: Address;
  topics: Hex[];
  data: Hex;
  blockNumber: bigint;
  txHash: Hex;
  logIndex: number;
}

export interface TxResult {
  hash: Hex;
  status: "success" | "reverted";
  logs: RawLog[];
  gasUsed: bigint;
  contractAddress?: Address;
  error?: string;
}

/** Read access to a chain. */
export interface ChainReader {
  readonly kind: "local" | "tachi";
  readonly chainId: number;
  call(to: Address, data: Hex, from?: Address): Promise<Hex>;
  blockNumber(): Promise<bigint>;
  timestamp(): Promise<bigint>;
  /** Logs for the given contracts. Local: eth_getLogs. Tachi: the relayers' receipt log store. */
  getLogs(fromBlock: bigint, toBlock: bigint, addresses: Address[]): Promise<RawLog[]>;
  /** Move time forward (local) or wait (tachi). */
  advanceTime(seconds: number): Promise<void>;
  /** Mine (local) or wait for (tachi) n blocks. */
  mine(n: number): Promise<void>;
}

/** A key that submits transactions and pays gas (deployer, relayers). */
export interface ChainSender {
  readonly address: Address;
  send(to: Address, data: Hex): Promise<TxResult>;
  deploy(abi: readonly unknown[], bytecode: Hex, args?: readonly unknown[]): Promise<TxResult>;
}

// ------------------------------------------------------------------ local (Anvil)

export const anvilChain = defineChain({
  id: 31337,
  name: "Anvil",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["http://127.0.0.1:8545"] } },
});

export class AnvilReader implements ChainReader {
  readonly kind = "local" as const;
  readonly chainId = 31337;
  readonly client: PublicClient;
  constructor(readonly rpcUrl = "http://127.0.0.1:8545") {
    this.client = createPublicClient({ chain: anvilChain, transport: http(rpcUrl) }) as PublicClient;
  }
  async call(to: Address, data: Hex, from?: Address): Promise<Hex> {
    const r = await this.client.call({ to, data, account: from });
    return r.data ?? "0x";
  }
  blockNumber() {
    // uncached: viem caches the block number for the polling interval (4 s), and a scripted
    // round finishes faster than that, so a cached head cut recent Sold logs out of getLogs
    return this.client.getBlockNumber({ cacheTime: 0 });
  }
  async timestamp() {
    return (await this.client.getBlock()).timestamp;
  }
  async getLogs(fromBlock: bigint, toBlock: bigint, addresses: Address[]): Promise<RawLog[]> {
    const logs = await this.client.getLogs({ address: addresses, fromBlock, toBlock });
    return logs.map((l) => ({
      address: l.address,
      topics: l.topics as Hex[],
      data: l.data,
      blockNumber: l.blockNumber ?? 0n,
      txHash: l.transactionHash ?? "0x",
      logIndex: l.logIndex ?? 0,
    }));
  }
  async advanceTime(seconds: number) {
    await this.client.request({ method: "evm_increaseTime" as never, params: [seconds] as never });
    await this.client.request({ method: "evm_mine" as never, params: [] as never });
  }
  async mine(n: number) {
    await this.client.request({ method: "anvil_mine" as never, params: [`0x${n.toString(16)}`] as never });
  }
}

export class AnvilSender implements ChainSender {
  readonly address: Address;
  readonly wallet: WalletClient;
  private queue: Promise<unknown> = Promise.resolve();
  constructor(readonly reader: AnvilReader, privateKey: Hex) {
    const account = privateKeyToAccount(privateKey);
    this.address = account.address;
    this.wallet = createWalletClient({ account, chain: anvilChain, transport: http(reader.rpcUrl) });
  }
  /** Serialize sends per key so nonces never collide. */
  private serial<T>(f: () => Promise<T>): Promise<T> {
    const next = this.queue.then(f, f);
    this.queue = next.catch(() => undefined);
    return next;
  }
  send(to: Address, data: Hex): Promise<TxResult> {
    return this.serial(() => this.sendRaw({ to, data }));
  }
  deploy(abi: readonly unknown[], bytecode: Hex, args: readonly unknown[] = []): Promise<TxResult> {
    const data = (encodeDeployData as (x: unknown) => Hex)({ abi, bytecode, args });
    return this.serial(() => this.sendRaw({ data }));
  }
  private async sendRaw(p: { to?: Address; data: Hex }): Promise<TxResult> {
    const c = this.reader.client;
    let gas: bigint;
    try {
      gas = await c.estimateGas({ account: this.address, to: p.to, data: p.data });
    } catch (e) {
      return { hash: "0x", status: "reverted", logs: [], gasUsed: 0n, error: shortError(e) };
    }
    // Tachi caps every tx at 1M gas, deployments included (see D14): enforce the same locally.
    if (gas > TACHI_GAS_CAP) throw new Error(`gas ${gas} exceeds Tachi's 1,000,000 cap`);
    const limit = min(TACHI_GAS_CAP, (gas * 13n) / 10n);
    const hash = await this.wallet.sendTransaction({
      account: this.wallet.account!,
      chain: anvilChain,
      to: p.to,
      data: p.data,
      gas: limit,
    });
    const rc = await c.waitForTransactionReceipt({ hash });
    return {
      hash,
      status: rc.status,
      gasUsed: rc.gasUsed,
      contractAddress: rc.contractAddress ?? undefined,
      logs: rc.logs.map((l) => ({
        address: l.address,
        topics: l.topics as Hex[],
        data: l.data,
        blockNumber: rc.blockNumber,
        txHash: hash,
        logIndex: l.logIndex ?? 0,
      })),
    };
  }
}

// ------------------------------------------------------------------ Tachi Signet
// Written against @tachibtc/tachi-sdk-ts 0.3.0. NOT executed during the local build (no
// funded keys yet). See SETUP.md and `pnpm tachi:check`.

type TachiSdk = typeof import("@tachibtc/tachi-sdk-ts");
let sdkPromise: Promise<TachiSdk> | undefined;
const sdk = () => (sdkPromise ??= import("@tachibtc/tachi-sdk-ts"));

function tachiLogFile(): string {
  return join(dataDir("tachi"), "logs.jsonl");
}

export class TachiReader implements ChainReader {
  readonly kind = "tachi" as const;
  readonly chainId = 1413695561;
  constructor(readonly baseUrl = "https://rpc-signet.tachibtc.com") {}
  async client() {
    const { TachiClient } = await sdk();
    return new TachiClient({ baseUrl: this.baseUrl, timeoutMs: 30_000 });
  }
  async call(to: Address, data: Hex, from?: Address): Promise<Hex> {
    const c = await this.client();
    const r = await c.evmCall({ to, data, from });
    if (r.status !== 1) throw new Error(`evmCall reverted: ${r.error ?? r.return_data ?? "unknown"}`);
    return (r.return_data ?? "0x") as Hex;
  }
  async blockNumber(): Promise<bigint> {
    const res = await fetch(`${this.baseUrl}/tachi_nodeInfo`);
    const j = (await res.json()) as { latest_block_height: number };
    return BigInt(j.latest_block_height);
  }
  async timestamp(): Promise<bigint> {
    const res = await fetch(`${this.baseUrl}/tachi_nodeInfo`);
    const j = (await res.json()) as { latest_block_time: number };
    return BigInt(j.latest_block_time);
  }
  /** Tachi has no log query endpoint: read the receipt log store written by our senders. */
  async getLogs(fromBlock: bigint, toBlock: bigint, addresses: Address[]): Promise<RawLog[]> {
    const f = tachiLogFile();
    if (!existsSync(f)) return [];
    const want = new Set(addresses.map((a) => a.toLowerCase()));
    const out: RawLog[] = [];
    for (const line of readFileSync(f, "utf8").split("\n")) {
      if (!line) continue;
      const l = JSON.parse(line) as Omit<RawLog, "blockNumber"> & { blockNumber: string };
      const bn = BigInt(l.blockNumber);
      if (bn < fromBlock || bn > toBlock || !want.has(l.address.toLowerCase())) continue;
      out.push({ ...l, blockNumber: bn });
    }
    return out;
  }
  async advanceTime(seconds: number) {
    await new Promise((r) => setTimeout(r, seconds * 1000));
  }
  async mine(n: number) {
    const start = await this.blockNumber();
    while ((await this.blockNumber()) < start + BigInt(n)) await new Promise((r) => setTimeout(r, 2000));
  }
}

export class TachiSender implements ChainSender {
  readonly address: Address;
  readonly pubKey: Hex;
  private queue: Promise<unknown> = Promise.resolve();
  private constructor(readonly reader: TachiReader, private readonly pk: Hex, address: Address, pubKey: Hex) {
    this.address = address;
    this.pubKey = pubKey;
  }
  static async create(reader: TachiReader, pk: Hex): Promise<TachiSender> {
    const { evmAddressFromPubKey } = await sdk();
    const pub = xOnlyPubKey(pk);
    return new TachiSender(reader, pk, evmAddressFromPubKey(pub.slice(2)) as Address, pub);
  }
  private serial<T>(f: () => Promise<T>): Promise<T> {
    const next = this.queue.then(f, f);
    this.queue = next.catch(() => undefined);
    return next;
  }
  /** Spendable (unlocked, unspent) VTXOs owned by this key, in sats. */
  async spendable(): Promise<{ id: string; amount: bigint }[]> {
    const c = await this.reader.client();
    const r = await c.getAddressVtxos(this.pubKey.slice(2));
    return r.vtxos.filter((v) => !v.spent && !v.locked).map((v) => ({ id: v.id, amount: BigInt(v.amount) }));
  }
  send(to: Address, data: Hex): Promise<TxResult> {
    return this.serial(() => this.submit({ to, data }));
  }
  deploy(abi: readonly unknown[], bytecode: Hex, args: readonly unknown[] = []): Promise<TxResult> {
    const data = (encodeDeployData as (x: unknown) => Hex)({ abi, bytecode, args });
    return this.serial(() => this.submit({ data }));
  }
  private async submit(p: { to?: Address; data: Hex }): Promise<TxResult> {
    const s = await sdk();
    const c = await this.reader.client();
    // 1. simulate (reverted txs still spend gas and the nonce on Tachi)
    const sim = await c.evmCall({ from: this.address, to: p.to, data: p.data });
    if (sim.status !== 1) {
      return { hash: "0x", status: "reverted", logs: [], gasUsed: 0n, error: sim.error ?? "simulation reverted" };
    }
    const gasLimit = min(s.MAX_GAS_PER_EVM_CALL, (BigInt(sim.gas_used) * 13n) / 10n + 30_000n);
    const gasPrice = s.MIN_GAS_PRICE;
    const fee = s.maxGasFeeSats({ gasLimit, gasPrice });
    // 2. pick VTXOs to cover the max fee; change back to self
    const vtxos = (await this.spendable()).sort((a, b) => (a.amount > b.amount ? -1 : 1));
    const inputs: string[] = [];
    let total = 0n;
    for (const v of vtxos) {
      if (total >= fee) break;
      inputs.push(v.id);
      total += v.amount;
    }
    if (total < fee) throw new Error(`not enough spendable VTXOs on ${this.pubKey}: need ${fee} sats, have ${total}`);
    const outputs = total > fee ? [{ owner: this.pubKey.slice(2), amount: total - fee }] : [];
    const nonce = await c.getEvmNonce(this.pubKey.slice(2));
    const common = { inputs, outputs, pubKey: this.pubKey.slice(2), nonce, gasLimit, gasPrice };
    const tx = p.to
      ? s.buildCallTx({ ...common, to: p.to, data: p.data })
      : s.buildDeployTx({ ...common, initCode: p.data });
    const signed = await s.signEVMTx(tx, (h) => schnorrSign(this.pk, h));
    const hash = (await s.evmTxHash(signed)) as Hex;
    await c.sendEvmTx(signed);
    // 3. wait for the receipt (rejects until the tx is in a block)
    let rc: Awaited<ReturnType<typeof c.getEvmReceipt>> | undefined;
    for (let i = 0; i < 90 && !rc; i++) {
      try {
        rc = await c.getEvmReceipt(hash);
      } catch {
        await new Promise((r) => setTimeout(r, 2000));
      }
    }
    if (!rc) throw new Error(`no receipt for ${hash} after 3 minutes`);
    const bn = await this.reader.blockNumber();
    const logs: RawLog[] = rc.logs.map((l, i) => ({
      address: l.address as Address,
      topics: l.topics as Hex[],
      data: l.data as Hex,
      blockNumber: bn,
      txHash: hash,
      logIndex: i,
    }));
    for (const l of logs) appendFileSync(tachiLogFile(), JSON.stringify({ ...l, blockNumber: l.blockNumber.toString() }) + "\n");
    return {
      hash,
      status: rc.status === 1 ? "success" : "reverted",
      gasUsed: BigInt(rc.gas_used),
      contractAddress: rc.contract_address as Address | undefined,
      logs,
      error: rc.error,
    };
  }
}

function min(a: bigint, b: bigint) {
  return a < b ? a : b;
}

let errorNames: Map<string, string> | undefined;
/** selector -> custom error name, across every Omerta ABI. */
async function loadErrorNames(): Promise<void> {
  const { artifacts } = await import("./artifacts.js");
  const m = new Map<string, string>();
  for (const a of Object.values(artifacts))
    for (const it of a.abi as readonly { type: string; name?: string; inputs?: readonly { type: string }[] }[])
      if (it.type === "error" && it.name)
        try {
          m.set(toFunctionSelector(`${it.name}(${(it.inputs ?? []).map((i) => i.type).join(",")})`), it.name);
        } catch {
          /* tuple-typed error: skip */
        }
  errorNames = m;
}
void loadErrorNames().catch(() => {});

/** One-line error text; custom revert selectors are named, e.g. "... 0xfbd0656a. [NoCommit]". */
export function shortError(e: unknown): string {
  const m = e instanceof Error ? ((e as { shortMessage?: string }).shortMessage ?? e.message) : String(e);
  const full = e instanceof Error ? `${e.message} ${(e as { details?: string }).details ?? ""}` : String(e);
  let name = "";
  for (const hex of full.match(/0x[0-9a-fA-F]{8}/g) ?? []) {
    const n = errorNames?.get(hex.slice(0, 10).toLowerCase());
    if (n) {
      name = ` [${n}]`;
      break;
    }
  }
  return m.split("\n")[0]!.slice(0, 300) + name;
}
