import {
  type Address,
  type Hex,
  type LocalAccount,
  encodePacked,
  hashTypedData,
  keccak256,
  stringToHex,
  toHex,
} from "viem";
import type { BackroomMsg, Pact, Quote } from "./types.js";

export const SERVICE = stringToHex("btc-risk-signal", { size: 32 });

export const quoteTypes = {
  Quote: [
    { name: "seller", type: "address" },
    { name: "service", type: "bytes32" },
    { name: "price", type: "uint256" },
    { name: "round", type: "uint64" },
    { name: "expiry", type: "uint64" },
    { name: "nonce", type: "bytes32" },
  ],
} as const;

export const pactTypes = {
  Pact: [
    { name: "members", type: "address[]" },
    { name: "service", type: "bytes32" },
    { name: "floor", type: "uint256" },
    { name: "fromRound", type: "uint64" },
    { name: "toRound", type: "uint64" },
    { name: "salt", type: "bytes32" },
  ],
} as const;

export const repudiateTypes = {
  Repudiate: [
    { name: "pactHash", type: "bytes32" },
    { name: "member", type: "address" },
  ],
} as const;

export const forwardTypes = {
  ForwardRequest: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "value", type: "uint256" },
    { name: "gas", type: "uint256" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint48" },
    { name: "data", type: "bytes" },
  ],
} as const;

export const msgTypes = {
  Msg: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "round", type: "uint64" },
    { name: "seq", type: "uint64" },
    { name: "bodyHash", type: "bytes32" },
  ],
} as const;

export const marketDomain = (chainId: number, market: Address) =>
  ({ name: "OmertaMarket", version: "2", chainId, verifyingContract: market }) as const;
export const courtDomain = (chainId: number, court: Address) =>
  ({ name: "OmertaCourt", version: "2", chainId, verifyingContract: court }) as const;
export const forwarderDomain = (chainId: number, forwarder: Address) =>
  ({ name: "OmertaForwarder", version: "1", chainId, verifyingContract: forwarder }) as const;
export const backroomDomain = (chainId: number, market: Address) =>
  ({ name: "OmertaBackroom", version: "2", chainId, verifyingContract: market }) as const;

export function sortMembers(members: Address[]): Address[] {
  return [...members].sort((a, b) => (BigInt(a) < BigInt(b) ? -1 : 1));
}

export function signQuote(acct: LocalAccount, chainId: number, market: Address, q: Quote): Promise<Hex> {
  return acct.signTypedData({ domain: marketDomain(chainId, market), types: quoteTypes, primaryType: "Quote", message: q });
}

export function pactHash(chainId: number, court: Address, p: Pact): Hex {
  return hashTypedData({ domain: courtDomain(chainId, court), types: pactTypes, primaryType: "Pact", message: p });
}

export function signPact(acct: LocalAccount, chainId: number, court: Address, p: Pact): Promise<Hex> {
  return acct.signTypedData({ domain: courtDomain(chainId, court), types: pactTypes, primaryType: "Pact", message: p });
}

export function signRepudiate(acct: LocalAccount, chainId: number, court: Address, pactH: Hex): Promise<Hex> {
  return acct.signTypedData({
    domain: courtDomain(chainId, court),
    types: repudiateTypes,
    primaryType: "Repudiate",
    message: { pactHash: pactH, member: acct.address },
  });
}

export function signMsg(acct: LocalAccount, chainId: number, market: Address, m: BackroomMsg): Promise<Hex> {
  return acct.signTypedData({ domain: backroomDomain(chainId, market), types: msgTypes, primaryType: "Msg", message: m });
}

export function msgDigest(chainId: number, market: Address, m: BackroomMsg): Hex {
  return hashTypedData({ domain: backroomDomain(chainId, market), types: msgTypes, primaryType: "Msg", message: m });
}

export interface ForwardRequestData {
  from: Address;
  to: Address;
  value: bigint;
  gas: bigint;
  deadline: number;
  data: Hex;
  signature: Hex;
}

/** An agent signs a forward request; any relayer can submit it to RelayForwarder.execute. */
export async function signForward(
  acct: LocalAccount,
  chainId: number,
  forwarder: Address,
  p: { to: Address; data: Hex; nonce: bigint; gas?: bigint; deadline: number },
): Promise<ForwardRequestData> {
  const gas = p.gas ?? 800_000n;
  const signature = await acct.signTypedData({
    domain: forwarderDomain(chainId, forwarder),
    types: forwardTypes,
    primaryType: "ForwardRequest",
    message: { from: acct.address, to: p.to, value: 0n, gas, nonce: p.nonce, deadline: p.deadline, data: p.data },
  });
  return { from: acct.address, to: p.to, value: 0n, gas, deadline: p.deadline, data: p.data, signature };
}

/** Commitment = keccak256(abi.encode(pactHash, payout, salt)), as in OmertaCourt.commitmentOf. */
export { encodeAbiParameters } from "viem";
import { encodeAbiParameters } from "viem";
export function commitmentOf(pactH: Hex, payout: Address, salt: Hex): Hex {
  return keccak256(encodeAbiParameters([{ type: "bytes32" }, { type: "address" }, { type: "bytes32" }], [pactH, payout, salt]));
}

/** Simple Merkle root (sorted pairs, keccak) over message digests, for back-room anchoring. */
export function merkleRoot(leaves: Hex[]): Hex {
  if (leaves.length === 0) return toHex(0n, { size: 32 });
  let level = [...leaves];
  while (level.length > 1) {
    const next: Hex[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const a = level[i]!;
      const b = level[i + 1] ?? a;
      const [x, y] = BigInt(a) < BigInt(b) ? [a, b] : [b, a];
      next.push(keccak256(encodePacked(["bytes32", "bytes32"], [x, y])));
    }
    level = next;
  }
  return level[0]!;
}

export function randomBytes32(): Hex {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return toHex(b);
}
