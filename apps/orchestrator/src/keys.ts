// pnpm keys: generate the Tachi keys (deployer, 2 relayers, back room, agents) and write them
// to .env. Prints ONLY public data: EVM address, x-only pubkey and tb1p taproot address.
// Keys are even-y so viem's address equals Tachi's msg.sender (D15).
//   --force         replace existing keys
//   --file <path>   write to another env file (default: <repo>/.env)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Hex } from "viem";
import { evmAddress, generateEvenYKey, isEvenY, repoRoot, taprootAddress, xOnlyPubKey } from "@omerta/core";

const ROLES = ["DEPLOYER", "RELAYER1", "RELAYER2", "BACKROOM", "SELLER1", "SELLER2", "SELLER3", "BUYER1", "BUYER2", "OWNER"];
const GAS_ROLES = new Set(["DEPLOYER", "RELAYER1", "RELAYER2"]);
const fi = process.argv.indexOf("--file");
const file = fi > 0 ? process.argv[fi + 1]! : join(repoRoot(), ".env");
const force = process.argv.includes("--force");

let text = existsSync(file) ? readFileSync(file, "utf8") : "";
const get = (k: string) => text.match(new RegExp(`^${k}=(.*)$`, "m"))?.[1]?.trim() ?? "";
const set = (k: string, v: string) => {
  const re = new RegExp(`^${k}=.*$`, "m");
  text = re.test(text) ? text.replace(re, `${k}=${v}`) : `${text}${text.endsWith("\n") || !text ? "" : "\n"}${k}=${v}\n`;
};

const rows: string[][] = [];
let created = 0;
for (const role of ROLES) {
  const k = `${role}_PRIVATE_KEY`;
  let pk = get(k) as Hex;
  if (force || !/^0x[0-9a-fA-F]{64}$/.test(pk) || !isEvenY(pk)) {
    pk = generateEvenYKey();
    set(k, pk);
    created++;
  }
  const x = xOnlyPubKey(pk);
  rows.push([role, evmAddress(pk), x, taprootAddress(x), GAS_ROLES.has(role) ? "needs sats" : "signs only"]);
}
writeFileSync(file, text);
console.log(`${created} key(s) generated, written to ${file} (private keys are NOT printed)\n`);
console.log(["role", "EVM address (msg.sender)", "x-only pubkey", "taproot (signet)", "gas"].join(" | "));
for (const r of rows) console.log(r.join(" | "));
console.log("\nFund ONLY the 3 'needs sats' keys on Tachi (see SETUP.md). Agents never pay gas.");
