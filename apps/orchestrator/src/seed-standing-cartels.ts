// Seed standing cartels for the Try It confession (TRY_IT_NETWORK=local for Anvil; default Tachi).
// Read-only on the chain: it reads sales and references, and only signs pacts off-chain.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { privateKeyToAccount } from "viem/accounts";
import { Omerta, dataDir, loadDeployment, loadEnv, makeReader, roleKey } from "@omerta/core";
import { findCartelWindow, readMarketHistory, signStandingCartels } from "./standing-cartels.js";

loadEnv();
const NET = process.env.TRY_IT_NETWORK === "local" ? "local" : "tachi";
const dep = loadDeployment(NET);
const om = new Omerta(makeReader(NET), dep);

const sellers = dep.agents.sellers.map((s, i) => ({
  address: s.address,
  acct: privateKeyToAccount(roleKey(NET, `SELLER${i + 1}`)),
}));
const members = [...sellers].sort((a, b) => (a.address.toLowerCase() < b.address.toLowerCase() ? -1 : 1)).map((s) => s.address);
const h = await readMarketHistory(om);
const w = findCartelWindow(h.sales, members, h.refAt, h.currentRound);
if (!w) throw new Error("No window of 3 rounds where every seller has 2 qualifying receipts at or above 1.05x the reference.");
console.log(`Window rounds ${w.fromRound}-${w.toRound}, floor ${Number(w.floor) / 1e18} (reference ${Number(h.refAt(w.fromRound)) / 1e18}), receipts per member: ${w.receiptIds.map((r) => r.length)}`);

const cartels = await signStandingCartels(om, dep.chainId, sellers, w, 5);
const out = join(dataDir(NET), "standing-cartels.json");
writeFileSync(out, JSON.stringify(cartels, null, 2));
console.log(`Wrote ${cartels.length} standing cartels to ${out}`);
