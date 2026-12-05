// pnpm tachi:deploy -- --yes : deploy Omerta to Tachi Signet with the .env keys.
// NOT run during the local build. Spends sats from the deployer and relayers.
// Run pnpm tachi:check first. Every unit was verified deployable (< 1M gas) by pnpm tachi:simulate.
import { TachiReader, TachiSender, deploymentPath, env, loadEnv, omt, roleKey } from "@omerta/core";
import { rolesFor } from "./world.js";

loadEnv();
if (!process.argv.includes("--yes")) {
  console.log("This sends ~45 real transactions to Tachi Signet. Re-run with: pnpm tachi:deploy -- --yes");
  process.exit(1);
}
const reader = new TachiReader(env("TACHI_RPC_URL", "https://rpc-signet.tachibtc.com"));
const deployer = await TachiSender.create(reader, roleKey("tachi", "DEPLOYER"));
const relayers = [await TachiSender.create(reader, roleKey("tachi", "RELAYER1")), await TachiSender.create(reader, roleKey("tachi", "RELAYER2"))] as const;
const host = env("SELLER_HOST", "127.0.0.1");
const { deployAll } = await import("@omerta/core");
const d = await deployAll(reader, rolesFor("tachi", deployer, [relayers[0], relayers[1]], 4101, host), {
  network: "tachi",
  chainId: 1413695561,
  roundLength: Number(env("TACHI_ROUND_SECONDS", "600")),
  initialReference: omt(2),
  log: (s) => console.log(`  - ${s}`),
});
const ex = env("TACHI_EXPLORER", "https://signet.tachibtcscan.com");
for (const [k, v] of Object.entries(d.contracts)) console.log(`  ${k.padEnd(18)} ${ex}/address/${v}`);
console.log(`wrote ${deploymentPath("tachi")}`);
