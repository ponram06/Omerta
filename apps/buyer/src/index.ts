// Buyer client for the omerta-quote x402 scheme. The buyer agent can only spend through its
// BuyerTreasury: the treasury contract, not the prompt, decides ALLOWED or REJECTED.
import { type Address, type Hex, type LocalAccount, hexToString } from "viem";
import { type DecodedEvent, type Omerta, type Quote, type ReceiptFinality, checkFinality, fromWire, postJson } from "@omerta/core";

export interface Offer {
  sellerUrl: string;
  quote: Quote;
  sig: Hex;
}

export interface Purchase {
  outcome: "ALLOWED" | "REJECTED" | "FAILED" | "PENDING";
  reason?: string;
  saleId?: bigint;
  seller: Address;
  price: bigint;
  txHash?: Hex;
  finality?: ReceiptFinality;
  signal?: unknown;
  error?: string;
}

/** Step 1: ask the seller; it answers 402 with a signed quote. */
export async function getOffer(sellerUrl: string, asset = "BTC"): Promise<Offer> {
  const r = await fetch(`${sellerUrl}/signal?asset=${asset}`, { signal: AbortSignal.timeout(20_000) });
  if (r.status !== 402) throw new Error(`${sellerUrl}: expected 402, got ${r.status}`);
  const j = fromWire<{ accepts: { scheme: string; extra: { quote: Quote; sig: Hex } }[] }>(await r.text());
  const a = j.accepts.find((x) => x.scheme === "omerta-quote");
  if (!a) throw new Error(`${sellerUrl}: no omerta-quote scheme offered`);
  return { sellerUrl, quote: a.extra.quote, sig: a.extra.sig };
}

export const reasonText = (b: Hex) => hexToString(b, { size: 32 }).replace(/\0+$/, "");

/** Steps 2-4: pay through the treasury (agent signs, relayer submits), then fetch the signal. */
export async function payAndFetch(o: {
  om: Omerta;
  agent: LocalAccount;
  treasury: Address;
  offer: Offer;
  relayerUrls: string[];
}): Promise<Purchase> {
  const { om, offer } = o;
  const base = { seller: offer.quote.seller, price: offer.quote.price };
  const req = await om.signForward(o.agent, "BuyerTreasury", "buy", [offer.quote, offer.sig], o.treasury);
  let res: { status: string; hash: Hex; error?: string; events: DecodedEvent[] } | undefined;
  let lastErr = "";
  for (const url of o.relayerUrls) {
    try {
      const got = await postJson<NonNullable<typeof res>>(`${url}/forward`, { request: req });
      res = got;
      if (got.status === "success") break;
      lastErr = got.error ?? "reverted";
    } catch (e) {
      lastErr = String(e);
    }
  }
  if (!res || res.status !== "success") return { ...base, outcome: "FAILED", error: lastErr };
  const tx = res as { hash: Hex; events: DecodedEvent[] };
  const rej = tx.events.find((e) => e.event === "Rejected" && e.address.toLowerCase() === o.treasury.toLowerCase());
  if (rej) return { ...base, outcome: "REJECTED", reason: reasonText(rej.args.reason as Hex), txHash: tx.hash };
  const ok = tx.events.find((e) => e.event === "Allowed" && e.address.toLowerCase() === o.treasury.toLowerCase() && String(e.args.seller).toLowerCase() === base.seller.toLowerCase() && BigInt(e.args.price as bigint) === base.price);
  if (!ok) return { ...base, outcome: "FAILED", error: "no Allowed/Rejected event", txHash: tx.hash };
  const saleId = ok.args.saleId as bigint;
  const finality = om.reader.kind === "tachi" ? await checkFinality(tx.hash) : undefined;
  if (finality && !finality.l1Txid) {
    return { ...base, outcome: finality.stage === "failed" ? "FAILED" : "PENDING", reason: finality.stage, saleId, txHash: tx.hash, finality };
  }
  const payment = Buffer.from(JSON.stringify({ nonce: offer.quote.nonce, saleId: saleId.toString(), txHash: tx.hash })).toString("base64");
  const r = await fetch(`${offer.sellerUrl}/signal?asset=BTC`, { headers: { "x-payment": payment }, signal: AbortSignal.timeout(20_000) });
  const signal = r.ok ? fromWire(await r.text()) : undefined;
  return { ...base, outcome: "ALLOWED", saleId, txHash: tx.hash, finality, signal, error: r.ok ? undefined : `signal HTTP ${r.status}` };
}
