// pnpm tachi:demo : a short live run on Tachi Signet (real rounds, real blocks; slow).
// NOT run during the local build. Needs pnpm tachi:deploy first and funded relayers.
// Story: 3 calibration rounds, a seeded pact, 2 cartel rounds, confession through both
// relayers, payout, refund claim. withdrawRefund needs 30 more blocks:
//   pnpm tachi:demo -- --withdraw <pactHash> <treasury>
import { SERVICE, loadDeployment, loadEnv, omt, pactHash, randomBytes32, roleKey, sortMembers } from "@omerta/core";
import { Session } from "./session.js";
import { SELLER_PROFILES, connect } from "./world.js";

loadEnv();
const w = await connect("tachi", loadDeployment("tachi"));
const S = new Session({ w, useLlm: !process.argv.includes("--mock"), seed: 1, court: true, cartel: "CartelPact", portBase: 4200, network: "tachi-signet", log: console.log });
const wi = process.argv.indexOf("--withdraw");
if (wi > 0) {
  await S.start([], []);
  const r = await S.tx("withdrawRefund", [process.argv[wi + 1], process.argv[wi + 2]]);
  console.log(`withdrawRefund: ${r.status} ${r.error ?? r.hash}`);
  await S.stop();
  process.exit(0);
}
await S.start(
  SELLER_PROFILES.map((p, i) => ({ name: p.name, vendor: p.vendor, key: roleKey("tachi", p.role), policy: { markupBps: 200 }, port: 4101 + i })),
  w.d.agents.buyers.map((b, i) => ({ name: b.name, key: roleKey("tachi", `BUYER${i + 1}`), treasury: b.treasury })),
);
const start = Number(S.round);
for (let i = 0; i < 3; i++) await S.playRound();
const [s1, s2] = S.sellers;
const pact = { members: sortMembers(S.sellers.map((s) => s.address)), service: SERVICE, floor: omt(2.2), fromRound: S.round + 2n, toRound: S.round + 6n, salt: randomBytes32() };
console.log(await s1!.propose(pact));
for (let i = 0; i < 4; i++) await S.playRound();
const st = s2!.pacts.get(pactHash(w.om.chainId, w.om.addr("OmertaCourt"), pact))!;
const c = await S.confess(s2!, st);
console.log(c.summary, c.reveals);
const b = S.buyers[0]!;
const ids = S.purchases.filter((p) => p.buyer === b.name && p.outcome === "ALLOWED" && p.round >= Number(pact.fromRound)).map((p) => p.saleId!);
const cl = await S.tx("claimRefund", [st.hash, b.treasury, ids]);
console.log(`claimRefund ${cl.status}; after 30 blocks run: pnpm tachi:demo -- --withdraw ${st.hash} ${b.treasury}`);
console.log(`rounds ${start}-${S.round}; payout address ${c.payout ?? "-"}`);
await S.stop();
