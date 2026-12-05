// Standalone seller server at a fixed price: pnpm --filter @omerta/seller start -- 1 2.1
// (the full seller AGENT, which changes prices, runs in the orchestrator: pnpm demo / experiment)
import { Omerta, agentAccount, loadDeployment, loadEnv, makeReader, networkFromEnv, omt } from "@omerta/core";
import { startSellerServer } from "./index.js";

loadEnv();
const n = Number(process.argv[2] ?? 1);
const price = omt(process.argv[3] ?? "2.1");
const kind = networkFromEnv();
const om = new Omerta(makeReader(kind), loadDeployment(kind));
const port = 4100 + n;
await startSellerServer({
  name: `seller${n}`,
  port,
  om,
  key: agentAccount(kind, `SELLER${n}`),
  network: kind === "tachi" ? "tachi-signet" : "anvil-local",
  getPrice: () => price,
  log: console.log,
});
console.log(`seller${n} x402 server on http://127.0.0.1:${port}/signal [${kind}]`);
