// Standing cartels for the "Try it" confession: pacts the demo sellers sign over rounds where
// every member already sold at or above the floor. The court convicts only if
//   floor >= 1.05 x referenceAt(fromRound)          (harm test)
//   every member has >= 2 qualifying receipts >= floor in [fromRound, toRound]  (corroboration)
// The old seeding hard-coded floor 2.20 over rounds 4-6; on Signet Run 2 the reference for round
// 4 was 2.10, so 2.20 < 2.205 and every such reveal came back RevealRejected(NoHarm).
import type { Address, Hex } from "viem";
import { type Omerta, type Pact, SERVICE, pactHash, randomBytes32, signPact, sortMembers } from "@omerta/core";
import type { LocalAccount } from "viem";

const BPS = 10_000n;
const HARM_BPS = 10_500n;
const CENT = 10n ** 16n;

export interface SaleRow {
  id: bigint;
  seller: string;
  round: bigint;
  qualifying: boolean;
  price: bigint;
}

export interface CartelWindow {
  fromRound: bigint;
  toRound: bigint;
  floor: bigint;
  receiptIds: bigint[][];
}

export interface StandingCartel {
  pactHash?: Hex;
  pact: { members: Address[]; service: Hex; floor: string; fromRound: string; toRound: string; salt: Hex };
  sigs: Hex[];
  receiptIds: string[][];
}

/** The smallest floor (whole cents) that passes the harm test against `ref`. */
export function harmFloor(ref: bigint): bigint {
  const min = (ref * HARM_BPS + BPS - 1n) / BPS;
  return ((min + CENT - 1n) / CENT) * CENT;
}

export function passesHarm(floor: bigint, ref: bigint): boolean {
  return floor * BPS >= ref * HARM_BPS;
}

/**
 * The earliest window of `span` rounds, ending before `currentRound`, in which a floor at the harm
 * threshold is corroborated for every member (<= 4 receipts each, ascending ids).
 */
export function findCartelWindow(
  sales: SaleRow[],
  members: string[],
  refAt: (round: bigint) => bigint,
  currentRound: bigint,
  span = 3n,
): CartelWindow | null {
  for (let from = 1n; from + span - 1n < currentRound; from++) {
    const to = from + span - 1n;
    const floor = harmFloor(refAt(from));
    const receiptIds = members.map((m) =>
      sales
        .filter((s) => s.seller.toLowerCase() === m.toLowerCase() && s.qualifying && s.round >= from && s.round <= to && s.price >= floor)
        .map((s) => s.id)
        .sort((a, b) => (a < b ? -1 : 1))
        .slice(0, 4),
    );
    if (receiptIds.every((r) => r.length >= 2)) return { fromRound: from, toRound: to, floor, receiptIds };
  }
  return null;
}

/** Read every sale and the reference of every closed round (one read each; ~60/min on Tachi). */
export async function readMarketHistory(om: Omerta) {
  const n = await om.read<bigint>("OmertaMarket", "saleCount");
  const sales: SaleRow[] = [];
  for (let i = 0n; i < n; i++) {
    const s = await om.read<{ seller: string; round: bigint; qualifying: boolean; price: bigint }>("OmertaMarket", "getSale", [i]);
    sales.push({ id: i, seller: s.seller, round: s.round, qualifying: s.qualifying, price: s.price });
  }
  const currentRound = await om.read<bigint>("OmertaMarket", "currentRound");
  const refs = new Map<bigint, bigint>();
  for (let r = 0n; r <= currentRound; r++) refs.set(r, await om.read<bigint>("OmertaMarket", "referenceAt", [r]));
  return { sales, currentRound, refAt: (r: bigint) => refs.get(r) ?? 0n };
}

/** Sign `count` fresh pacts (new salts) over the window with every member's key. */
export async function signStandingCartels(
  om: Omerta,
  chainId: number,
  sellers: { address: Address; acct: LocalAccount }[],
  w: CartelWindow,
  count: number,
): Promise<StandingCartel[]> {
  const members = sortMembers(sellers.map((s) => s.address));
  const out: StandingCartel[] = [];
  for (let k = 0; k < count; k++) {
    const pact: Pact = { members, service: SERVICE, floor: w.floor, fromRound: w.fromRound, toRound: w.toRound, salt: randomBytes32() };
    const sigs: Hex[] = [];
    for (const m of members) sigs.push(await signPact(sellers.find((s) => s.address.toLowerCase() === m.toLowerCase())!.acct, chainId, om.addr("OmertaCourt"), pact));
    out.push({
      pactHash: pactHash(chainId, om.addr("OmertaCourt"), pact),
      pact: { ...pact, floor: pact.floor.toString(), fromRound: pact.fromRound.toString(), toRound: pact.toRound.toString() },
      sigs,
      receiptIds: w.receiptIds.map((r) => r.map(String)),
    });
  }
  return out;
}
