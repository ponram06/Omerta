// READ-ONLY: asks Tachi Signet to simulate deploying every unit (POST /tachi_evmCall without
// `to`). Nothing is broadcast and no key is needed. Prints the gas each deploy would use
// against the 1,000,000 cap.   pnpm tachi:simulate
import { encodeDeployData, type Hex } from "viem";
import { TachiReader, facetArtifacts, loadEnv } from "@omerta/core";

loadEnv();
const Z = "0x000000000000000000000000000000000000dEaD";
const special: Record<string, unknown[]> = {
  RelayForwarder: [],
  OMT: [Z],
  OmertaBond: [Z, Z],
  TreasuryFactory: [Z, Z, Z, Z, Z, Z, 50n * 10n ** 18n],
};
const reader = new TachiReader(process.env.TACHI_RPC_URL || "https://rpc-signet.tachibtc.com");
const c = await reader.client();
let worst = 0;
let failed = 0;
for (const [name, art] of Object.entries(facetArtifacts)) {
  const args = special[name] ?? [Z]; // every facet takes its `next` facet address
  const data = (encodeDeployData as (x: unknown) => Hex)({ abi: art.abi, bytecode: art.bytecode, args });
  try {
    const r = await c.evmCall({ data, from: "0x0000000000000000000000000000000000000001" });
    const gas = Number(r.gas_used ?? 0);
    worst = Math.max(worst, gas);
    if (r.status !== 1) failed++;
    console.log(`${name.padEnd(16)} status=${r.status} gas_used=${r.gas_used} ${r.error ?? ""}`);
  } catch (e) {
    failed++;
    console.log(`${name.padEnd(16)} error: ${(e as Error).message.slice(0, 160)}`);
  }
  await new Promise((r) => setTimeout(r, 1200)); // stay under ~60 calls/min
}
console.log(`\n${failed === 0 ? "ALL DEPLOYABLE" : `${failed} FAILED`}; worst ${worst} gas of 1,000,000`);
process.exit(failed === 0 ? 0 : 1);
