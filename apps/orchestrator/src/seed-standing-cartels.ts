import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { privateKeyToAccount } from "viem/accounts";
import {
  dataDir,
  loadDeployment,
  loadEnv,
  makeReader,
  Omerta,
  omt,
  pactHash,
  randomBytes32,
  roleKey,
  SERVICE,
  signPact,
  sortMembers,
} from "@omerta/core";

loadEnv();
const dep = loadDeployment("tachi");
const reader = makeReader("tachi");
const om = new Omerta(reader, dep);

const sellers = dep.agents.sellers.map((s, i) => ({
  address: s.address,
  acct: privateKeyToAccount(roleKey("tachi", `SELLER${i + 1}`)),
}));
const members = sortMembers(sellers.map((s) => s.address));
const n = await om.read<bigint>("OmertaMarket", "saleCount");
const bySeller = new Map<string, string[]>(members.map((m) => [m.toLowerCase(), []]));
const floor = omt(2.2);

for (let i = 0n; i < n; i++) {
  const s = await om.read<{ seller: string; price: bigint; round: bigint }>("OmertaMarket", "getSale", [i]);
  if (s.round >= 4n && s.round <= 6n && s.price >= floor) {
    const arr = bySeller.get(s.seller.toLowerCase());
    if (arr && arr.length < 4) arr.push(i.toString());
  }
}

const receiptIds = members.map((m) => bySeller.get(m.toLowerCase())!);
console.log("Qualifying receipt counts:", receiptIds.map((r) => r.length));
if (receiptIds.some((r) => r.length < 2)) {
  throw new Error("Not enough qualifying receipts in rounds 4-6 to seed standing cartels.");
}

const cartels = [];
for (let k = 0; k < 5; k++) {
  const pact = { members, service: SERVICE, floor, fromRound: 4n, toRound: 6n, salt: randomBytes32() };
  const sigs = [];
  for (const m of members) {
    const acct = sellers.find((s) => s.address.toLowerCase() === m.toLowerCase())!.acct;
    sigs.push(await signPact(acct, dep.chainId, om.addr("OmertaCourt"), pact));
  }
  const h = pactHash(dep.chainId, om.addr("OmertaCourt"), pact);
  cartels.push({
    pactHash: h,
    pact: { ...pact, floor: pact.floor.toString(), fromRound: pact.fromRound.toString(), toRound: pact.toRound.toString() },
    sigs,
    receiptIds,
  });
}

const out = join(dataDir("tachi"), "standing-cartels.json");
writeFileSync(out, JSON.stringify(cartels, null, 2));
console.log(`Wrote ${cartels.length} standing cartels to ${out}`);
