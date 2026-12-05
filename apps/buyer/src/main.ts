// Standalone buyer: buys one signal from a seller URL.
//   pnpm --filter @omerta/buyer start -- http://127.0.0.1:4101 1
import { Omerta, agentAccount, fmtOmt, loadDeployment, loadEnv, makeReader, networkFromEnv } from "@omerta/core";
import { getOffer, payAndFetch } from "./index.js";

loadEnv();
const url = process.argv[2] ?? "http://127.0.0.1:4101";
const n = Number(process.argv[3] ?? 1);
const kind = networkFromEnv();
const d = loadDeployment(kind);
const om = new Omerta(makeReader(kind), d);
for (const b of d.agents.buyers) om.registerTreasury(b.treasury);
const offer = await getOffer(url);
console.log(`offer: ${fmtOmt(offer.quote.price)} OMT from ${offer.quote.seller}`);
const p = await payAndFetch({
  om,
  agent: agentAccount(kind, `BUYER${n}`),
  treasury: d.agents.buyers[n - 1]!.treasury,
  offer,
  relayerUrls: [process.env.RELAYER1_URL ?? "http://127.0.0.1:4201", process.env.RELAYER2_URL ?? "http://127.0.0.1:4202"],
});
console.log(p.outcome, p.reason ?? "", p.txHash ?? "", p.finality?.l1Txid ?? "", p.signal ?? "");
