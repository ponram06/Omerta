import { env } from "./env.js";

export interface ReceiptFinality {
  stage: string;
  l1Txid?: string;
  /** when the indexer last asked tachi_txStatus (ms since epoch) */
  checkedAt?: number;
  /** how many times it has asked */
  checks?: number;
}

/** Tachi may anchor an earlier epoch in a later settlement transaction. */
export async function checkFinality(hash: string, baseUrl = env("TACHI_RPC_URL", "https://rpc-signet.tachibtc.com")): Promise<ReceiptFinality> {
  const id = hash.replace(/^0x/i, "").toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(id)) return { stage: "unknown" };
  try {
    const url = new URL("/tachi_txStatus", baseUrl);
    url.searchParams.set("hash", id);
    const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) return { stage: "unknown" };
    const status = await response.json();
    if (status.tx_hash?.toLowerCase() !== id) return { stage: "unknown" };
    if (status.finality === "l1_anchored" && status.code === 0 && /^[0-9a-f]{64}$/i.test(status.l1_settlement_txid)) {
      return { stage: "l1_anchored", l1Txid: status.l1_settlement_txid };
    }
    const pending = ["mempool", "committed", "epoch_closed", "failed", "not_found"];
    return { stage: pending.includes(status.finality) ? status.finality : "unknown" };
  } catch {
    return { stage: "unknown" };
  }
}
