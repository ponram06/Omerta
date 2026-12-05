import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  type Abi,
  type Address,
  type Hex,
  type LocalAccount,
  decodeEventLog,
  decodeFunctionResult,
  encodeFunctionData,
} from "viem";
import { artifacts, type ContractName } from "./artifacts.js";
import type { ChainReader, ChainSender, RawLog, TxResult } from "./chain.js";
import { dataDir } from "./paths.js";
import type { Deployment } from "./types.js";
import { signForward } from "./eip712.js";

export function deploymentPath(network: "local" | "tachi"): string {
  return join(dataDir("deployments"), `${network}.json`);
}

export function loadDeployment(network: "local" | "tachi"): Deployment {
  const p = deploymentPath(network);
  if (!existsSync(p)) throw new Error(`no deployment at ${p}; run pnpm local (or pnpm tachi:deploy)`);
  return JSON.parse(readFileSync(p, "utf8")) as Deployment;
}

export function saveDeployment(d: Deployment): void {
  writeFileSync(deploymentPath(d.network), JSON.stringify(d, null, 2));
}

export interface DecodedEvent {
  contract: string;
  address: Address;
  event: string;
  args: Record<string, unknown>;
  blockNumber: bigint;
  txHash: Hex;
  logIndex: number;
}

/** Typed-enough access to the deployed Omerta contracts. */
export class Omerta {
  private byAddress = new Map<string, ContractName>();
  constructor(
    readonly reader: ChainReader,
    readonly d: Deployment,
  ) {
    for (const [name, addr] of Object.entries(d.contracts)) this.byAddress.set(addr.toLowerCase(), name as ContractName);
    for (const b of d.agents.buyers) this.byAddress.set(b.treasury.toLowerCase(), "BuyerTreasury");
  }

  get chainId() {
    return this.d.chainId;
  }
  addr(name: keyof Deployment["contracts"]): Address {
    return this.d.contracts[name];
  }
  registerTreasury(a: Address) {
    this.byAddress.set(a.toLowerCase(), "BuyerTreasury");
  }

  encode(name: ContractName, fn: string, args: readonly unknown[] = []): Hex {
    return encodeFunctionData({ abi: artifacts[name].abi as Abi, functionName: fn, args } as never);
  }

  async read<T = unknown>(name: ContractName, fn: string, args: readonly unknown[] = [], at?: Address): Promise<T> {
    const to = at ?? this.d.contracts[name as keyof Deployment["contracts"]];
    const data = this.encode(name, fn, args);
    const ret = await this.reader.call(to, data);
    return decodeFunctionResult({ abi: artifacts[name].abi as Abi, functionName: fn, data: ret } as never) as T;
  }

  /** A relayer (or deployer) calls a contract directly. */
  call(sender: ChainSender, name: ContractName, fn: string, args: readonly unknown[] = [], at?: Address): Promise<TxResult> {
    const to = at ?? this.d.contracts[name as keyof Deployment["contracts"]];
    return sender.send(to, this.encode(name, fn, args));
  }

  /** Agent signs; relayer submits through RelayForwarder. The agent never pays gas. */
  async forward(
    agent: LocalAccount,
    relayer: ChainSender,
    name: ContractName,
    fn: string,
    args: readonly unknown[] = [],
    at?: Address,
  ): Promise<TxResult> {
    const req = await this.signForward(agent, name, fn, args, at);
    return this.call(relayer, "RelayForwarder", "execute", [req]);
  }

  async signForward(agent: LocalAccount, name: ContractName, fn: string, args: readonly unknown[] = [], at?: Address) {
    const to = at ?? this.d.contracts[name as keyof Deployment["contracts"]];
    const nonce = await this.read<bigint>("RelayForwarder", "nonces", [agent.address]);
    const now = Number(await this.reader.timestamp());
    return signForward(agent, this.chainId, this.addr("RelayForwarder"), {
      to,
      data: this.encode(name, fn, args),
      nonce,
      deadline: now + 3600,
    });
  }

  decode(logs: RawLog[]): DecodedEvent[] {
    const out: DecodedEvent[] = [];
    for (const l of logs) {
      const name = this.byAddress.get(l.address.toLowerCase());
      if (!name) continue;
      try {
        const ev = decodeEventLog({ abi: artifacts[name].abi as Abi, data: l.data, topics: l.topics as [Hex, ...Hex[]] });
        out.push({
          contract: name,
          address: l.address,
          event: String(ev.eventName),
          args: (ev.args ?? {}) as Record<string, unknown>,
          blockNumber: l.blockNumber,
          txHash: l.txHash,
          logIndex: l.logIndex,
        });
      } catch {
        /* event from an inherited/unknown ABI: skip */
      }
    }
    return out;
  }

  allAddresses(): Address[] {
    return [...this.byAddress.keys()] as Address[];
  }
}

/** JSON helper: bigint -> string. */
export function jsonSafe<T>(v: T): unknown {
  return JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? x.toString() : x)));
}
