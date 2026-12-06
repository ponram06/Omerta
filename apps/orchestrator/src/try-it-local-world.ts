// pnpm try-it:local-world: a local-chain world for testing the Try It server (never Signet).
// Starts Anvil, deploys everything (data/deployments/local.json), plays 8 scripted rounds in
// which the three sellers price at 2.25 OMT without any pact, then keeps Anvil running so
// `TRY_IT_NETWORK=local pnpm try-it` can buy and confess against it. Ctrl+C stops Anvil.
import { ensureAnvil, loadEnv, omt, roleKey } from "@omerta/core";
import { Session } from "./session.js";
import { SELLER_PROFILES, deployLocal } from "./world.js";

loadEnv();
const port = Number(process.env.ANVIL_PORT ?? 8545);
const anvil = await ensureAnvil({ port, fresh: true });
const w = await deployLocal(anvil.rpcUrl, { roundLength: 60, sellerPortBase: 4710 });
const S = new Session({ w, useLlm: false, seed: 5, court: true, cartel: "CartelPact", portBase: 4700, network: "anvil-local" });
await S.start(
  SELLER_PROFILES.map((p, i) => ({ name: p.name, vendor: p.vendor, key: roleKey("local", p.role), policy: { silentPrice: omt(2.25) } })),
  w.d.agents.buyers.map((b, i) => ({ name: b.name, key: roleKey("local", `BUYER${i + 1}`), treasury: b.treasury })),
);
for (let k = 0; k < 8; k++) await S.playRound();
await S.stop();
console.log(`local world ready on ${anvil.rpcUrl}: round ${S.round}, reference ${Number(S.ref) / 1e18}, ${S.stats.allowed} sales allowed`);
console.log("Anvil keeps running. Press Ctrl+C to stop.");
const shutdown = async () => {
  await anvil.stop();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
setInterval(() => {}, 1 << 30);
