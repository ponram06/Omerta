import type { Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { AnvilReader, AnvilSender, type ChainReader, type ChainSender, TachiReader, TachiSender } from "./chain.js";
import { env } from "./env.js";

export type NetworkKind = "local" | "tachi";

/** Anvil's well-known dev keys (public test keys, local only). */
export const ANVIL_KEYS: Hex[] = [
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
  "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
  "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a",
  "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6",
  "0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a",
  "0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba",
  "0x92db14e403b83dfe3df233f83dfa3a0d7096f21ca9b0d6d6b8d88b2b4ec1564e",
  "0x4bbbf85ce3377467afe5d46f804f221813b2bb87f24d81f60f1fcdbf7cbf4356",
  "0xdbda1821b80551c9d65939329250298aa3472ba22feea921c0cf5d620ea67b97",
  "0x2a871d0798f97d79848a013d4936a73bf4cc922c825d33c1cf7073dff6d409c6",
];

/** Role -> key. Local uses Anvil dev keys unless overridden; Tachi requires .env keys. */
export function roleKey(kind: NetworkKind, role: string): Hex {
  // Local runs use Anvil's funded dev keys; the .env keys are for Tachi (they hold no Anvil ETH).
  const fromEnv = env(`${role}_PRIVATE_KEY`);
  if (fromEnv && (kind === "tachi" || env("LOCAL_USE_ENV_KEYS") === "1")) return fromEnv as Hex;
  if (kind === "tachi") throw new Error(`${role}_PRIVATE_KEY missing in .env (run pnpm keys)`);
  const idx: Record<string, number> = {
    DEPLOYER: 0,
    RELAYER1: 1,
    RELAYER2: 2,
    BACKROOM: 3,
    SELLER1: 4,
    SELLER2: 5,
    SELLER3: 6,
    BUYER1: 7,
    BUYER2: 8,
    OWNER: 9,
  };
  const i = idx[role];
  if (i === undefined) throw new Error(`unknown role ${role}`);
  return ANVIL_KEYS[i]!;
}

export function agentAccount(kind: NetworkKind, role: string) {
  return privateKeyToAccount(roleKey(kind, role));
}

export function makeReader(kind: NetworkKind): ChainReader {
  return kind === "local" ? new AnvilReader(env("ANVIL_RPC_URL", "http://127.0.0.1:8545")) : new TachiReader(env("TACHI_RPC_URL", "https://rpc-signet.tachibtc.com"));
}

export async function makeSender(kind: NetworkKind, reader: ChainReader, role: string): Promise<ChainSender> {
  const pk = roleKey(kind, role);
  return kind === "local" ? new AnvilSender(reader as AnvilReader, pk) : TachiSender.create(reader as TachiReader, pk);
}

export function networkFromEnv(): NetworkKind {
  return (env("CHAIN", "local") === "tachi" ? "tachi" : "local") as NetworkKind;
}
