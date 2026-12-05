// Relayer: submits every transaction and pays its gas. Agents only sign.
// Run two instances (RELAYER1, RELAYER2); confessors send each reveal to both.
import type { Server } from "node:http";
import { type ChainSender, type ContractName, type Omerta, type TxResult, serveJson } from "@omerta/core";

export interface RelayerOptions {
  name: string;
  port: number;
  sender: ChainSender;
  om: Omerta;
  log?: (s: string) => void;
}

/** Permissionless calls a relayer will submit for anyone. */
const OPEN_CALLS: Record<string, Exclude<ContractName, "BuyerTreasury">> = {
  closeRound: "OmertaMarket",
  claimPayout: "OmertaCourt",
  sweepExpired: "OmertaCourt",
  claimRefund: "OmertaCourt",
  withdrawRefund: "OmertaCourt",
  flagTreasury: "OmertaCourt",
  repudiate: "OmertaCourt", // carries the member's own signature
  burnIfConvicted: "CartelPact",
  release: "CartelPact",
};

export function summarize(om: Omerta, r: TxResult) {
  return { hash: r.hash, status: r.status, error: r.error, gasUsed: r.gasUsed, events: om.decode(r.logs) };
}

export async function startRelayer(o: RelayerOptions): Promise<Server> {
  const { om, sender } = o;
  const log = o.log ?? (() => {});
  return serveJson(o.port, {
    "GET /health": async () => ({ body: { name: o.name, address: sender.address } }),
    "POST /forward": async ({ body }) => {
      const { request } = body as { request: unknown };
      const r = await om.call(sender, "RelayForwarder", "execute", [request]);
      log(`${o.name} forward -> ${r.status}${r.error ? ` (${r.error})` : ""}`);
      return { body: summarize(om, r) };
    },
    "POST /commit": async ({ body }) => {
      const { commitment } = body as { commitment: string };
      const r = await om.call(sender, "OmertaCourt", "commit", [commitment]);
      log(`${o.name} commit -> ${r.status}`);
      return { body: summarize(om, r) };
    },
    "POST /reveal": async ({ body }) => {
      const b = body as { pact: unknown; sigs: string[]; receiptIds: bigint[][]; payout: string; salt: string };
      const r = await om.call(sender, "OmertaCourt", "reveal", [b.pact, b.sigs, b.receiptIds, b.payout, b.salt]);
      log(`${o.name} reveal -> ${r.status}${r.error ? ` (${r.error})` : ""}`);
      return { body: summarize(om, r) };
    },
    "POST /tx": async ({ body }) => {
      const b = body as { fn: string; args: unknown[]; at?: `0x${string}` };
      const contract = Object.hasOwn(OPEN_CALLS, b.fn) ? OPEN_CALLS[b.fn] : undefined;
      if (!contract) return { status: 400, body: { error: `relayer does not submit ${b.fn}` } };
      const targets = [om.addr(contract)];
      if (contract === "CartelPact") targets.push(om.d.contracts.RetaliatingCartel);
      if (b.at !== undefined && !targets.some((a) => a.toLowerCase() === b.at?.toLowerCase())) {
        return { status: 400, body: { error: "unknown deployment address" } };
      }
      const r = await om.call(sender, contract, b.fn, b.args ?? [], b.at);
      log(`${o.name} ${b.fn} -> ${r.status}${r.error ? ` (${r.error})` : ""}`);
      return { body: summarize(om, r) };
    },
  });
}
