// pnpm tachi:check: READ-ONLY health check against Tachi Signet. Sends no transaction.
// Node height, gas balances (spendable VTXOs) of the deployer and relayers, EVM nonces, and
// the deployed market state if data/deployments/tachi.json exists.
import { existsSync } from "node:fs";
import { Omerta, TachiReader, TachiSender, deploymentPath, env, loadDeployment, loadEnv, roleKey } from "@omerta/core";

loadEnv();
const reader = new TachiReader(env("TACHI_RPC_URL", "https://rpc-signet.tachibtc.com"));
console.log(`Tachi RPC ${reader.baseUrl}`);
console.log(`block height ${await reader.blockNumber()}, block time ${new Date(Number(await reader.timestamp()) * 1000).toISOString()}`);
let ok = true;
for (const role of ["DEPLOYER", "RELAYER1", "RELAYER2"]) {
  try {
    const s = await TachiSender.create(reader, roleKey("tachi", role));
    const v = await s.spendable();
    const sats = v.reduce((t, x) => t + x.amount, 0n);
    const c = await reader.client();
    const nonce = await c.getEvmNonce(s.pubKey.slice(2));
    console.log(`${role.padEnd(9)} ${s.address}  spendable ${sats} sats in ${v.length} VTXO(s), nonce ${nonce}${sats === 0n ? "  <- fund this key" : ""}`);
    if (sats === 0n) ok = false;
  } catch (e) {
    ok = false;
    console.log(`${role.padEnd(9)} ${(e as Error).message}`);
  }
}
if (existsSync(deploymentPath("tachi"))) {
  const om = new Omerta(reader, loadDeployment("tachi"));
  console.log(`deployment: market ${om.addr("OmertaMarket")}, round ${await om.read("OmertaMarket", "currentRound")}, reference ${await om.read("OmertaMarket", "refPrice")}`);
} else console.log("no Tachi deployment yet (pnpm tachi:deploy)");
console.log(ok ? "\nREADY: gas keys funded." : "\nNOT READY: fund the keys marked above (see SETUP.md).");
