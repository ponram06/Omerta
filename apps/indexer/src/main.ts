// Standalone indexer: pnpm --filter @omerta/indexer start
// Serves http://127.0.0.1:4400/api/all. If the chain is down (e.g. after pnpm demo exits),
// it keeps serving the last cached snapshot from data/indexer/<network>.json.
import { Omerta, loadDeployment, loadEnv, makeReader, networkFromEnv } from "@omerta/core";
import { Indexer } from "./index.js";

loadEnv();
const kind = networkFromEnv();
const d = loadDeployment(kind);
const om = new Omerta(makeReader(kind), d);
for (const b of d.agents.buyers) om.registerTreasury(b.treasury);
const ix = new Indexer(om);
const port = Number(process.env.INDEXER_PORT ?? 4400);
await ix.serve(port);
console.log(`indexer on http://127.0.0.1:${port}/api/all [${kind}]`);
const every = kind === "tachi" ? 20_000 : 2_000;
const loop = async () => {
  await ix.poll();
  setTimeout(loop, every);
};
void loop();
