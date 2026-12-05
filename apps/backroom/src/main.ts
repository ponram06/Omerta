// Standalone back room: pnpm --filter @omerta/backroom start
import { Omerta, agentAccount, loadDeployment, loadEnv, makeReader, networkFromEnv } from "@omerta/core";
import { startBackroom } from "./index.js";

loadEnv();
const kind = networkFromEnv();
const om = new Omerta(makeReader(kind), loadDeployment(kind));
const port = Number(process.env.BACKROOM_PORT ?? 4301);
const relayerUrls = [process.env.RELAYER1_URL ?? "http://127.0.0.1:4201", process.env.RELAYER2_URL ?? "http://127.0.0.1:4202"];
await startBackroom({ port, om, key: agentAccount(kind, "BACKROOM"), relayerUrls, log: console.log });
console.log(`back room on http://127.0.0.1:${port} [${kind}]`);
