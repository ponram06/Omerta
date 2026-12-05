// Standalone relayer: pnpm --filter @omerta/relayer start -- 1   (or 2)
import { Omerta, loadDeployment, loadEnv, makeReader, makeSender, networkFromEnv } from "@omerta/core";
import { startRelayer } from "./index.js";

loadEnv();
const n = process.argv[2] === "2" ? 2 : 1;
const kind = networkFromEnv();
const reader = makeReader(kind);
const d = loadDeployment(kind);
const om = new Omerta(reader, d);
for (const b of d.agents.buyers) om.registerTreasury(b.treasury);
const sender = await makeSender(kind, reader, `RELAYER${n}`);
const port = Number(process.env[`RELAYER${n}_PORT`] ?? 4200 + n);
await startRelayer({ name: `relayer${n}`, port, sender, om, log: console.log });
console.log(`relayer${n} (${sender.address}) on http://127.0.0.1:${port} [${kind}]`);
