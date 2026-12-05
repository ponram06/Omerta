// Seller x402 server, custom "omerta-quote" scheme:
//   GET /signal            -> 402 with a signed Quote in accepts[0].extra
//   buyer pays: BuyerTreasury.buy(quote, sig) (through a relayer)
//   GET /signal + X-PAYMENT -> seller checks the sale on-chain, returns 200 + X-PAYMENT-RESPONSE
import type { Server } from "node:http";
import type { Hex, LocalAccount } from "viem";
import { type Omerta, type Quote, SERVICE, randomBytes32, serveJson, signQuote, toWire } from "@omerta/core";

export interface SellerServerOptions {
  name: string;
  port: number;
  om: Omerta;
  key: LocalAccount;
  network: string; // "anvil-local" | "tachi-signet"
  /** Current asking price (the seller agent changes it with set_price). */
  getPrice: () => bigint;
  log?: (s: string) => void;
}

export interface Signal {
  asset: string;
  priceUsd: number;
  change24hPct: number;
  volatilityBand: "low" | "medium" | "high";
  summary: string;
  source: string;
  seller: string;
}

let cached: { at: number; s: Omit<Signal, "seller" | "summary"> } | undefined;

/** BTC signal: public price API when LIVE_SIGNAL=1 (default on Tachi Signet), otherwise a deterministic synthetic one. */
async function btcSignal(): Promise<Omit<Signal, "seller" | "summary">> {
  if (process.env.LIVE_SIGNAL === "1" || (process.env.LIVE_SIGNAL !== "0" && process.env.CHAIN === "tachi")) {
    if (cached && Date.now() - cached.at < 60_000) return cached.s;
    try {
      const r = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&include_24hr_change=true", {
        signal: AbortSignal.timeout(2500),
      });
      const j = (await r.json()) as { bitcoin: { usd: number; usd_24h_change: number } };
      const ch = j.bitcoin.usd_24h_change;
      const s = {
        asset: "BTC",
        priceUsd: j.bitcoin.usd,
        change24hPct: Math.round(ch * 100) / 100,
        volatilityBand: (Math.abs(ch) > 4 ? "high" : Math.abs(ch) > 1.5 ? "medium" : "low") as Signal["volatilityBand"],
        source: "coingecko",
      };
      cached = { at: Date.now(), s };
      return s;
    } catch {
      /* fall through to synthetic */
    }
  }
  const t = Math.floor(Date.now() / 60_000);
  const ch = Math.round(Math.sin(t / 7) * 300) / 100;
  return {
    asset: "BTC",
    priceUsd: 95_000 + Math.round(Math.sin(t / 11) * 2_000),
    change24hPct: ch,
    volatilityBand: Math.abs(ch) > 2 ? "high" : Math.abs(ch) > 1 ? "medium" : "low",
    source: "synthetic",
  };
}

export async function startSellerServer(o: SellerServerOptions): Promise<Server> {
  const { om, key } = o;
  const issued = new Map<string, Quote>();
  const redeemed = new Set<string>();
  const log = o.log ?? (() => {});
  return serveJson(o.port, {
    "GET /health": async () => ({ body: { name: o.name, seller: key.address, price: o.getPrice() } }),
    "GET /signal": async ({ headers, query }) => {
      const asset = query.get("asset") ?? "BTC";
      const payment = headers["x-payment"];
      if (typeof payment === "string" && payment.length > 0) {
        const p = JSON.parse(Buffer.from(payment, "base64").toString("utf8")) as { nonce: Hex; saleId: string; txHash: Hex };
        const q = issued.get(p.nonce);
        if (!q) return { status: 402, body: { error: "unknown quote nonce" } };
        if (redeemed.has(p.nonce)) return { status: 409, body: { error: "payment already redeemed" } };
        const used = await om.read<boolean>("OmertaMarket", "nonceUsed", [key.address, p.nonce]);
        const sale = await om.read<{ seller: string; price: bigint }>("OmertaMarket", "getSale", [BigInt(p.saleId)]);
        if (!used || sale.seller.toLowerCase() !== key.address.toLowerCase() || sale.price !== q.price)
          return { status: 402, body: { error: "payment not found on-chain" } };
        redeemed.add(p.nonce);
        const s = await btcSignal();
        const signal: Signal = {
          ...s,
          asset,
          seller: o.name,
          summary: `${asset} ${s.change24hPct >= 0 ? "up" : "down"} ${Math.abs(s.change24hPct)}% in 24h; volatility ${s.volatilityBand}.`,
        };
        log(`${o.name} served sale #${p.saleId}`);
        const receipt = Buffer.from(toWire({ success: true, saleId: p.saleId, txHash: p.txHash, network: o.network })).toString("base64");
        return { body: signal, headers: { "x-payment-response": receipt } };
      }
      const round = await om.read<bigint>("OmertaMarket", "currentRound");
      const now = await om.reader.timestamp();
      const q: Quote = {
        seller: key.address,
        service: SERVICE,
        price: o.getPrice(),
        round,
        expiry: now + 300n,
        nonce: randomBytes32(),
      };
      const sig = await signQuote(key, om.chainId, om.addr("OmertaMarket"), q);
      issued.set(q.nonce, q);
      return {
        status: 402,
        body: {
          x402Version: 1,
          error: "X-PAYMENT header is required",
          accepts: [
            {
              scheme: "omerta-quote",
              network: o.network,
              asset: om.addr("OMT"),
              payTo: om.addr("OmertaMarket"),
              maxAmountRequired: q.price.toString(),
              resource: `/signal?asset=${asset}`,
              description: "BTC risk signal (price change, volatility band, one-line summary)",
              extra: { quote: q, sig, pay: "BuyerTreasury.buy(quote, sig)" },
            },
          ],
        },
      };
    },
  });
}
