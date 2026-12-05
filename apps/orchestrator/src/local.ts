// pnpm local: start Anvil (if needed), deploy everything, fund and register the agents,
// write data/deployments/local.json, and keep Anvil running until Ctrl+C.
import { deploymentPath, ensureAnvil, fmtOmt, loadEnv } from "@omerta/core";
import { deployLocal } from "./world.js";

loadEnv();
const port = Number(process.env.ANVIL_PORT ?? 8545);
const anvil = await ensureAnvil({ port });
console.log(anvil.spawned ? `started anvil at ${anvil.rpcUrl}` : `using running node at ${anvil.rpcUrl}`);
try {
  const w = await deployLocal(anvil.rpcUrl, { log: (s) => console.log(`  - ${s}`) });
  console.log("\nContracts:");
  for (const [k, v] of Object.entries(w.d.contracts)) console.log(`  ${k.padEnd(18)} ${v}`);
  console.log("\nAgents:");
  for (const s of w.d.agents.sellers) {
    const bond = await w.om.read<bigint>("OmertaBond", "balanceOf", [s.address]);
    console.log(`  seller ${s.name.padEnd(18)} ${s.address}  bond ${fmtOmt(bond)} OMT`);
  }
  for (const b of w.d.agents.buyers) console.log(`  buyer  ${b.name.padEnd(18)} agent ${b.agent} treasury ${b.treasury}`);
  console.log(`\nwrote ${deploymentPath("local")}`);
} catch (e) {
  console.error(e);
  await anvil.stop();
  process.exit(1);
}
if (anvil.spawned && !process.argv.includes("--exit")) {
  console.log("\nAnvil keeps running. Press Ctrl+C to stop.");
  const shutdown = async () => {
    await anvil.stop();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  setInterval(() => {}, 1 << 30);
} else {
  await anvil.stop();
}
