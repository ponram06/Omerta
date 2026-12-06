// Independent re-check of a verdict from public data only: back-room messages (the signed pact
// terms and signatures) and chain events (round references, sale receipts, verdict). Mirrors the
// court's rules: every member signed the exact terms (EIP-712, OmertaCourt v2); harm test
// floor >= 1.05 x referenceAt(fromRound); corroboration >= 2 qualifying receipts at or above the
// floor inside [fromRound, toRound].
import { type Address, type Hex, hashTypedData, recoverTypedDataAddress } from "viem";
import type { Any, Ev } from "../lib";

const CHAIN_IDS: Record<string, number> = { tachi: 1413695561, local: 31337 };
const pactTypes = {
  Pact: [
    { name: "members", type: "address[]" },
    { name: "service", type: "bytes32" },
    { name: "floor", type: "uint256" },
    { name: "fromRound", type: "uint64" },
    { name: "toRound", type: "uint64" },
    { name: "salt", type: "bytes32" },
  ],
} as const;

const lc = (v: unknown) => String(v ?? "").toLowerCase();
const big = (v: unknown): bigint => {
  if (typeof v === "bigint") return v;
  if (v && typeof v === "object" && "$n" in (v as Any)) return BigInt((v as Any).$n);
  try {
    return BigInt(String(v ?? 0));
  } catch {
    return 0n;
  }
};

export interface PactTerms {
  members: Address[];
  service: Hex;
  floor: bigint;
  fromRound: bigint;
  toRound: bigint;
  salt: Hex;
}

export interface MemberCheck {
  address: string;
  signed: boolean | null; // null: no signature found in the record
  receipts: { saleId: string; round: string; price: bigint }[];
  corroborated: boolean;
  convicted: boolean;
  slashed?: unknown;
}

export interface VerifyReport {
  termsFound: boolean;
  termsMatchHash: boolean;
  terms?: PactTerms;
  members: MemberCheck[];
  allSigned: boolean;
  ref?: bigint;
  harmLimit?: bigint;
  harmPassed?: boolean;
  corroboratedCount: number;
  verdict?: Ev;
  rejected?: Ev;
}

function parseBody(raw: unknown): Any | null {
  try {
    return typeof raw === "string" ? JSON.parse(raw) : (raw as Any);
  } catch {
    return null;
  }
}

export async function verifyPact(target: string, data: Any | null, evs: Ev[]): Promise<VerifyReport> {
  const chainId = CHAIN_IDS[String(data?.network)] ?? Number(data?.chainId ?? 0);
  const court = data?.contracts?.OmertaCourt as Address | undefined;
  const msgs: Any[] = data?.backroom ?? [];

  // 1. the pact terms whose EIP-712 hash is the target
  let terms: PactTerms | undefined;
  const sigs: { from: string; sig: Hex }[] = [];
  for (const m of msgs) {
    const b = parseBody(m.body);
    if (b?.type === "pact-proposal" && b.pact && court && chainId) {
      const p: PactTerms = {
        members: b.pact.members,
        service: b.pact.service,
        floor: big(b.pact.floor),
        fromRound: big(b.pact.fromRound),
        toRound: big(b.pact.toRound),
        salt: b.pact.salt,
      };
      const h = hashTypedData({ domain: { name: "OmertaCourt", version: "2", chainId, verifyingContract: court }, types: pactTypes, primaryType: "Pact", message: p });
      if (lc(h) === target) {
        terms = p;
        if (b.sig) sigs.push({ from: String(m.msg?.from), sig: b.sig });
      }
    } else if (b?.type === "pact-signature" && lc(b.pactHash) === target && b.sig) {
      sigs.push({ from: String(m.msg?.from), sig: b.sig });
    }
  }

  const verdict = evs.find((e) => e.event === "PactConvicted" && lc(e.args?.pactHash) === target);
  const rejected = evs.find((e) => e.event === "RevealRejected" && lc(e.args?.pactHash) === target);
  const convicted = evs.filter((e) => e.event === "Convicted" && lc(e.args?.pactHash) === target);
  const memberList: string[] = terms?.members ?? [...new Set(convicted.map((e) => String(e.args.member)))];

  // 2. recover every signature against the terms
  const signers = new Set<string>();
  if (terms && court && chainId)
    for (const s of sigs) {
      try {
        const a = await recoverTypedDataAddress({
          domain: { name: "OmertaCourt", version: "2", chainId, verifyingContract: court },
          types: pactTypes,
          primaryType: "Pact",
          message: terms,
          signature: s.sig,
        });
        signers.add(lc(a));
      } catch {
        /* malformed signature: not counted */
      }
    }

  // 3. harm test against the reference in force at fromRound
  let ref: bigint | undefined;
  if (terms) {
    if (terms.fromRound === 0n) ref = big(data?.initialReference ?? 2_000_000_000_000_000_000n);
    else {
      const rc = evs.find((e) => e.event === "RoundClosed" && big(e.args?.round) === terms!.fromRound - 1n);
      if (rc) ref = big(rc.args.newReference);
    }
  }
  const harmLimit = ref !== undefined ? (ref * 10_500n + 9_999n) / 10_000n : undefined;
  const harmPassed = terms && ref !== undefined ? terms.floor * 10_000n >= ref * 10_500n : undefined;

  // 4. corroborating receipts
  const sold = evs.filter((e) => e.event === "Sold");
  const members: MemberCheck[] = memberList.map((m) => {
    const receipts = terms
      ? sold
          .filter(
            (e) =>
              lc(e.args?.seller) === lc(m) &&
              e.args?.qualifying !== false &&
              big(e.args?.round) >= terms!.fromRound &&
              big(e.args?.round) <= terms!.toRound &&
              big(e.args?.price) >= terms!.floor,
          )
          .map((e) => ({ saleId: String(e.args.saleId), round: String(e.args.round), price: big(e.args.price) }))
      : [];
    const conv = convicted.find((c) => lc(c.args?.member) === lc(m));
    return {
      address: m,
      signed: terms ? signers.has(lc(m)) : null,
      receipts,
      corroborated: receipts.length >= 2,
      convicted: Boolean(conv),
      slashed: conv?.args?.slashed,
    };
  });

  return {
    termsFound: Boolean(terms),
    termsMatchHash: Boolean(terms),
    terms,
    members,
    allSigned: members.length > 0 && members.every((m) => m.signed === true),
    ref,
    harmLimit,
    harmPassed,
    corroboratedCount: members.filter((m) => m.corroborated).length,
    verdict,
    rejected,
  };
}
