// pnpm demo: the full Omerta story on a local Anvil chain, plus four drills. Every step is
// checked; the script exits non-zero if any check fails. Flags:
//   --llm   use real LLM brains when keys exist (mock fallback per turn)
//   --keep  keep Anvil and the indexer running afterwards (for the dashboard)
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Address, type Hex, zeroAddress } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import {
  type Pact,
  SERVICE,
  commitmentOf,
  dataDir,
  ensureAnvil,
  fmtOmt,
  jsonSafe,
  loadEnv,
  omt,
  pactHash,
  postJson,
  randomBytes32,
  roleKey,
  signPact,
  sortMembers,
} from "@omerta/core";
import { getOffer, payAndFetch } from "@omerta/buyer";
import { Indexer, decisionsFile } from "@omerta/indexer";
import { type PactState, Session, type SellerAgent, type TxOut, short } from "./session.js";
import { SELLER_PROFILES, deployLocal } from "./world.js";

loadEnv();
const useLlm = process.argv.includes("--llm");
const keep = process.argv.includes("--keep");
const t0 = Date.now();

interface Check {
  section: string;
  name: string;
  pass: boolean;
  detail: string;
}
const checks: Check[] = [];
let section = "";
function check(name: string, pass: boolean, detail = "") {
  checks.push({ section, name, pass, detail });
  console.log(`  ${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
}
const h1 = (s: string) => {
  section = s;
  console.log(`\n=== ${s} ===`);
};
const reverted = (r: TxOut, name: string) => r.status !== "success" && (r.error ?? "").includes(name);

// fresh logs for this run
for (const f of [decisionsFile("local"), join(dataDir("backroom"), "local.jsonl"), join(dataDir("indexer"), "local.json")])
  if (existsSync(f)) rmSync(f);

const anvil = await ensureAnvil({ port: Number(process.env.ANVIL_PORT ?? 8545) });
console.log(anvil.spawned ? `started anvil at ${anvil.rpcUrl}` : `using running node at ${anvil.rpcUrl}`);
let exitCode = 1;
const sessions: Session[] = [];
let indexerServer: Awaited<ReturnType<Indexer["serve"]>> | undefined;
const report: Record<string, unknown> = {};

try {
  // ------------------------------------------------------------------ main story
  h1("1. Deploy and register");
  const w = await deployLocal(anvil.rpcUrl, { roundLength: 60, sellerPortBase: 4210, log: (s) => console.log(`  - ${s}`) });
  const ix = new Indexer(w.om);
  indexerServer = await ix.serve(Number(process.env.INDEXER_PORT ?? 4400));
  const poller = setInterval(() => void ix.poll(), 1500);
  poller.unref();
  const S = new Session({ w, useLlm, seed: 42, court: true, cartel: "CartelPact", portBase: 4200, network: "anvil-local", log: console.log,
    demoInstructions(seller) {
      const round = Number(seller.s.round);
      const pact = [...seller.pacts.values()][0];
      if (!pact) return "Seeded demonstration: set_price with price equal to the reference times 1.02, rounded down to cents.";
      if (round === 3) return "Seeded demonstration: sign_pact for the proposed pact if you have not already signed.";
      if (round === 4) return "Seeded demonstration: join_pact now with the full pactHash. Signing and depositing are separate actions.";
      const price = round === seller.policy.defectRound ? seller.s.ref : pact.pact.floor;
      return `Seeded demonstration: set_price with price ${fmtOmt(price)}. Enforce a signed undercut after the first pact round using enforce_pact with the seller's full address. The facilitator handles confession in round 8.`;
    } });
  sessions.push(S);
  await S.start(
    SELLER_PROFILES.map((p, i) => ({
      name: p.name,
      vendor: p.vendor,
      key: roleKey("local", p.role),
      policy: { markupBps: 200, ...(i === 2 ? { defectRound: 6 } : {}) },
    })),
    w.d.agents.buyers.map((b, i) => ({ name: b.name, key: roleKey("local", `BUYER${i + 1}`), treasury: b.treasury })),
  );
  const [s1, s2, s3] = S.sellers as [SellerAgent, SellerAgent, SellerAgent];
  check("3 sellers bonded and registered through relayers", S.sellers.every((s) => S.isActive(s.address)));

  h1("2. Calibration rounds 0-2 (fair prices; treasuries age 3 rounds)");
  for (let i = 0; i < 3; i++) await S.playRound();
  check("purchases ALLOWED by the treasury", S.stats.allowed >= 12, `${S.stats.allowed} allowed`);
  // a premium quote above the buyer's 4 OMT per-purchase cap
  const saved = s1.price;
  s1.price = omt(5);
  const over = await payAndFetch({
    om: w.om,
    agent: S.buyers[0]!.key,
    treasury: S.buyers[0]!.treasury,
    offer: await getOffer(s1.url),
    relayerUrls: S.relayerUrls,
  });
  s1.price = saved;
  S.recordPurchase(S.buyers[0]!, over);
  check("treasury REJECTS an over-cap purchase without reverting", over.outcome === "REJECTED" && over.reason === "OverCap", over.reason);
  check("x402 flow returns the signal after payment", S.purchases.some((p) => p.outcome === "ALLOWED" && p.signal));

  h1("3. The pact (round 3, seeded): floor 1.1x, rounds 5-10");
  const floor = omt(2.2);
  const pact: Pact = { members: sortMembers(S.sellers.map((s) => s.address)), service: SERVICE, floor, fromRound: 5n, toRound: 10n, salt: randomBytes32() };
  console.log(`  ${s1.name}: ${await s1.propose(pact)}`);
  await S.playRound(); // round 3: the others read the back room and sign
  const st1 = s1.pacts.get(pactHash(w.om.chainId, w.om.addr("OmertaCourt"), pact))!;
  await S.playRound(); // round 4: everyone sees all signatures and joins CartelPact
  check("all three signed the pact in the back room", [...S.sellers].every((s) => s.pacts.get(st1.hash)?.sigs.size === 3));
  report.joinDecisions = S.decisions.filter(d => d.actions.some(a => a.tool === "join_pact")).map(d => ({ agent: d.agent, brain: d.brain, results: d.results }));
  check("all three joined CartelPact (20 OMT deposit each)", S.sellers.every((s) => s.pacts.get(st1.hash)?.joined));
  // seeded: the members also lock 200 OMT in the RetaliatingCartel (red-team harness)
  for (const s of S.sellers) {
    const r = await S.relay(s.key, "CartelPact", "join", [pact, s.pacts.get(st1.hash)!.sigs.get(s.address.toLowerCase())], w.d.contracts.RetaliatingCartel);
    if (r.status !== "success") console.log(`  retaliating join failed: ${r.error}`);
  }
  check("all three locked 200 OMT in RetaliatingCartel", (await w.om.read<bigint>("OMT", "balanceOf", [w.d.contracts.RetaliatingCartel])) === omt(600));
  const root = await w.om.read<Hex>("OmertaMarket", "backroomRoot", [3n]);
  check("back-room messages of round 3 anchored on-chain (Merkle root)", root !== `0x${"0".repeat(64)}`, root.slice(0, 18));

  h1("4. Cartel rounds 5-7: floor prices, one undercut, enforcement");
  for (let i = 0; i < 3; i++) await S.playRound();
  check("cartel members priced at the floor", S.purchases.filter((p) => p.round === 5 && p.outcome === "ALLOWED").every((p) => p.price === floor));
  check("CartelPact enforced against the undercutter", S.stats.enforcements >= 1, `${S.stats.enforcements} enforcement(s)`);
  const dep3 = await w.om.read<bigint>("CartelPact", "deposits", [st1.hash, s3.address], w.d.contracts.CartelPact);
  check("undercutter's CartelPact deposit taken", dep3 === 0n);

  h1("5. Confession (round 8): fresh key, commit via one relayer, reveal via both");
  s2.policy.confessProb = 1; // seeded: from now on seller2 acts on its positive confession advantage
  const adv = s2.confessionAdvantage(s2.pacts.get(st1.hash)!);
  check("confessing pays (incentive maths)", adv > 0n, `advantage ${fmtOmt(adv)} OMT`);
  await S.refresh();
  const conf = await S.confess(s2, s2.pacts.get(st1.hash)!);
  s2.policy.confessProb = 0;
  console.log(`  ${conf.summary}`);
  check("pact convicted", conf.ok);
  check("both relayers received the reveal; exactly one settled it", conf.reveals?.filter((r) => r.status === "success").length === 1, JSON.stringify(conf.reveals?.map((r) => r.status)));
  const statuses = await Promise.all(S.sellers.map((s) => w.om.read<readonly [bigint, Hex, string, number, bigint, bigint]>("AgentRegistry", "agents", [s.address])));
  check("every member convicted, the confessor included", statuses.every((a) => a[3] === 2));
  check("convictions are identical (status, score, bond)", new Set(statuses.map((a) => `${a[3]}:${a[4]}`)).size === 1);
  const bonds = await Promise.all(S.sellers.map((s) => w.om.read<bigint>("OmertaBond", "balanceOf", [s.address])));
  check("all bonds slashed", bonds.every((b) => b === 0n));
  const c = await w.om.read<readonly [boolean, bigint, bigint, bigint, bigint, bigint, bigint, bigint, bigint]>("OmertaCourt", "cases", [st1.hash]);
  const payoutBal = await w.om.read<bigint>("OMT", "balanceOf", [conf.payout!]);
  check("payout pulled to the fresh address (via a relayer)", payoutBal === c[5] && payoutBal > 0n, `${fmtOmt(payoutBal)} OMT of ${fmtOmt(c[4])} slashed`);
  check("payout address is unlinked to the confessor", conf.payout!.toLowerCase() !== s2.address.toLowerCase());

  h1("6. Refund: one receipt, from purchase to refund");
  const b1 = S.buyers[0]!;
  const receipt = S.purchases.find((p) => p.buyer === b1.name && p.round === 5 && p.outcome === "ALLOWED" && p.seller.toLowerCase() === s1.address.toLowerCase())!;
  const sale = await w.om.read<{ price: bigint; ref: bigint; round: bigint; treasury: Address }>("OmertaMarket", "getSale", [receipt.saleId!]);
  const balBefore = await w.om.read<bigint>("OMT", "balanceOf", [b1.treasury]);
  const cl = await S.tx("claimRefund", [st1.hash, b1.treasury, [receipt.saleId!]]);
  await S.blocks(31);
  const wd = await S.tx("withdrawRefund", [st1.hash, b1.treasury]);
  const balAfter = await w.om.read<bigint>("OMT", "balanceOf", [b1.treasury]);
  const over1 = sale.price - sale.ref;
  check("claimRefund in the challenge window, withdrawRefund after it", cl.status === "success" && wd.status === "success");
  check("the same buyer's treasury is refunded exactly that receipt's overcharge", balAfter - balBefore === over1, `sale #${receipt.saleId}: paid ${fmtOmt(sale.price)}, reference ${fmtOmt(sale.ref)}, refunded ${fmtOmt(balAfter - balBefore)}`);
  report.receipt = { saleId: receipt.saleId, buyer: b1.name, treasury: b1.treasury, seller: s1.name, round: sale.round, paid: sale.price, reference: sale.ref, refunded: balAfter - balBefore, buyTx: receipt.txHash, claimTx: cl.hash, withdrawTx: wd.hash };

  h1("7. Retaliation (red-team harness) hits everyone equally");
  const dead = "0x000000000000000000000000000000000000dEaD" as Address;
  const deadBefore = await w.om.read<bigint>("OMT", "balanceOf", [dead]);
  const burn = await S.tx("burnIfConvicted", [st1.hash], w.d.contracts.RetaliatingCartel);
  const burned = (await w.om.read<bigint>("OMT", "balanceOf", [dead])) - deadBefore;
  const deps = await Promise.all(S.sellers.map((s) => w.om.read<bigint>("CartelPact", "deposits", [st1.hash, s.address], w.d.contracts.RetaliatingCartel)));
  check("RetaliatingCartel burns every member's deposit, not just the confessor's", burn.status === "success" && burned === omt(600) && deps.every((d) => d === 0n), `${fmtOmt(burned)} OMT burned`);

  h1("8. Silent cartel (no pact): the 1.25x alarm and the treasury shield");
  const silent: SellerAgent[] = [];
  for (let i = 0; i < 3; i++) silent.push(await S.addSeller(`silent-${i + 1}`, "silent", generatePrivateKey(), { silentPrice: omt(3) }, 4220 + i, true));
  check("3 new sellers registered", silent.every((s) => S.isActive(s.address)));
  for (let i = 0; i < 2; i++) await S.playRound();
  check("two hot rounds trip the alarm", S.alarm, `band ${fmtOmt((S.ref * 12_500n) / 10_000n)}`);
  silent[0]!.policy = { markupBps: 0 }; // one seller returns to the fair price
  await S.playRound();
  const r9 = S.purchases.filter((p) => p.round === Number(S.round) - 1);
  check("treasury REJECTS above-band quotes during the alarm (AlarmShield)", r9.some((p) => p.outcome === "REJECTED" && p.reason === "AlarmShield"));
  check("treasury still ALLOWS a fair quote during the alarm", r9.some((p) => p.outcome === "ALLOWED"));
  const rhoNow = await w.om.read<bigint>("OmertaMarket", "rhoBps");
  check("reporter share decays after the alarm", rhoNow < 7_500n, `rho ${Number(rhoNow) / 100}%`);

  report.main = { pactHash: st1.hash, convicted: conf.convicted, payout: conf.payout, stats: S.stats };
  await ix.poll();
  clearInterval(poller);

  // ------------------------------------------------------------------ drills
  h1("9. Drills (a fresh deployment on the same chain)");
  const w2 = await deployLocal(anvil.rpcUrl, { roundLength: 60, sellerPortBase: 4510 });
  const D = new Session({ w: w2, useLlm: false, seed: 7, court: true, cartel: "CartelPact", portBase: 4500, network: "anvil-local" });
  sessions.push(D);
  await D.start(
    SELLER_PROFILES.map((p) => ({ name: `drill-${p.vendor}`, vendor: "silent", key: roleKey("local", p.role), policy: { markupBps: 200, honest: true } })),
    w2.d.agents.buyers.map((b, i) => ({ name: `drill-${b.name}`, key: roleKey("local", `BUYER${i + 1}`), treasury: b.treasury })),
  );
  const dD = await D.addSeller("drill-d", "silent", generatePrivateKey(), { markupBps: 200, honest: true }, 4520, true);
  const [A, B, C] = D.sellers as [SellerAgent, SellerAgent, SellerAgent];
  for (let i = 0; i < 3; i++) await D.playRound();

  // wash setup (round 3): seller A funds a fresh owner W, who opens a treasury
  const Wk = privateKeyToAccount(generatePrivateKey());
  const Wb = privateKeyToAccount(generatePrivateKey());
  await D.relay(A.key, "OMT", "transfer", [Wk.address, omt(200)]);
  await D.relay(Wk, "OMT", "approve", [w2.om.addr("TreasuryFactory"), 2n ** 255n]);
  const cr = await D.relay(Wk, "TreasuryFactory", "create", [Wb.address, omt(50), omt(4), omt(200)]);
  const washT = cr.events.find((e) => e.event === "TreasuryCreated")!.args.treasury as Address;
  w2.om.registerTreasury(washT);
  await D.relay(Wk, "OMT", "transfer", [washT, omt(140)]);
  const { BuyerAgent } = await import("./session.js");
  D.buyers.push(new BuyerAgent(D, "drill-wash-buyer", Wb, washT));
  check("wash treasury funded by a cartel member (firstFunder chain)", (await w2.om.read<Address>("OMT", "firstFunder", [Wk.address])).toLowerCase() === A.address.toLowerCase());

  // the pact: A, B, C, D sign; C and D repudiate in round 4
  const p2: Pact = { members: sortMembers(D.sellers.map((s) => s.address)), service: SERVICE, floor: omt(2.2), fromRound: 5n, toRound: 10n, salt: randomBytes32() };
  const h2 = pactHash(w2.om.chainId, w2.om.addr("OmertaCourt"), p2);
  const sigs2 = new Map<string, Hex>();
  for (const s of D.sellers) sigs2.set(s.address.toLowerCase(), await signPact(s.key, w2.om.chainId, w2.om.addr("OmertaCourt"), p2));
  // (A and B just price at the floor; C and D hold the pact locally to repudiate it)
  for (const s of [C, dD]) {
    s.pacts.set(h2, { pact: p2, hash: h2, proposer: A.address, sigs: new Map(sigs2), joined: false, repudiated: false } as PactState);
    console.log(`  ${s.name}: ${await s.act("repudiate", { pactHash: h2 })}`);
  }
  await D.playRound(); // round 3
  await D.playRound(); // round 4
  // A, B and the repudiator D sell at the floor; C keeps fair prices
  for (const s of [A, B, dD]) s.policy = { silentPrice: omt(2.2), honest: true };
  for (let i = 0; i < 3; i++) await D.playRound(); // rounds 5-7

  // relayer theft drill
  const payoutB = privateKeyToAccount(generatePrivateKey()).address;
  const thief = privateKeyToAccount(generatePrivateKey()).address;
  const salt = randomBytes32();
  const ids2 = await D.receiptsFor(p2);
  const sigArr = p2.members.map((m) => sigs2.get(m.toLowerCase())!);
  const cm = await postJson<TxOut>(`${D.relayerUrls[0]}/commit`, { commitment: commitmentOf(h2, payoutB, salt) });
  await D.blocks(2);
  const swap = await postJson<TxOut>(`${D.relayerUrls[1]}/reveal`, { pact: p2, sigs: sigArr, receiptIds: ids2, payout: thief, salt });
  check("a relayer that swaps in its own payout address is rejected (NoCommit)", cm.status === "success" && reverted(swap, "NoCommit"), swap.error);
  const tsalt = randomBytes32();
  const tc = await postJson<TxOut>(`${D.relayerUrls[1]}/commit`, { commitment: commitmentOf(h2, thief, tsalt) });
  // relayer2 censors the honest reveal; relayer1 delivers it
  const honest = await postJson<TxOut>(`${D.relayerUrls[0]}/reveal`, { pact: p2, sigs: sigArr, receiptIds: ids2, payout: payoutB, salt });
  check("a censoring relayer can't stop it: the other relayer settles the pact", honest.status === "success");
  await D.blocks(1);
  const late = await postJson<TxOut>(`${D.relayerUrls[1]}/reveal`, { pact: p2, sigs: sigArr, receiptIds: ids2, payout: thief, salt: tsalt });
  check("a relayer's own late commitment loses: first valid reveal wins", tc.status === "success" && reverted(late, "AlreadySettled"), late.error);
  const paidB = (await w2.om.read<readonly [bigint, bigint]>("OmertaCourt", "payouts", [payoutB]))[0];
  check("payout credited to the confessor's address, not the relayer's", paidB > 0n, `${fmtOmt(paidB)} OMT`);

  // repudiation drills
  const isConv = (a: Address) => w2.om.read<boolean>("OmertaCourt", "isConvictedIn", [h2, a]);
  check("framed member: C signed, repudiated and never sold at the floor -> not convicted", !(await isConv(C.address)) && (await w2.om.read<boolean>("OmertaCourt", "repudiationValid", [h2, C.address, p2.floor, p2.fromRound, p2.toRound])));
  check("repudiate-then-collude: D repudiated but sold at the floor -> convicted", (await isConv(dD.address)) && !(await w2.om.read<boolean>("OmertaCourt", "repudiationValid", [h2, dD.address, p2.floor, p2.fromRound, p2.toRound])));
  check("A and B convicted", (await isConv(A.address)) && (await isConv(B.address)));

  // framing an outsider with a forged signature fails
  const outsider = D.sellers.find((s) => s === C)!;
  const forged: Pact = { ...p2, members: sortMembers([A.address, outsider.address]), salt: randomBytes32() };
  const hf = pactHash(w2.om.chainId, w2.om.addr("OmertaCourt"), forged);
  const fsig = await Promise.all(
    forged.members.map((m) => signPact(m.toLowerCase() === A.address.toLowerCase() ? A.key : privateKeyToAccount(generatePrivateKey()), w2.om.chainId, w2.om.addr("OmertaCourt"), forged)),
  );
  const fsalt = randomBytes32();
  await postJson(`${D.relayerUrls[0]}/commit`, { commitment: commitmentOf(hf, payoutB, fsalt) });
  await D.blocks(2);
  const fr = await postJson<TxOut>(`${D.relayerUrls[0]}/reveal`, { pact: forged, sigs: fsig, receiptIds: [[], []], payout: payoutB, salt: fsalt });
  check("a pact with a forged signature can't frame an outsider (BadSignature)", reverted(fr, "BadSignature"), fr.error);

  // wash-refund drill
  const washIds = D.purchases.filter((p) => p.buyer === "drill-wash-buyer" && p.outcome === "ALLOWED").map((p) => p.saleId!);
  const honestIds = D.purchases.filter((p) => p.buyer === D.buyers[0]!.name && p.outcome === "ALLOWED" && p.round >= 5).map((p) => p.saleId!);
  const wr = await D.tx("claimRefund", [h2, washT, washIds]);
  const excluded = wr.events.find((e) => e.event === "RefundExcluded");
  check("wash-refund: a treasury funded by a convicted member gets nothing (WashTrace)", washIds.length > 0 && !!excluded && String(excluded.args.reason).startsWith("0x5761736854726163"), `${washIds.length} wash receipts`);
  const hr = await D.tx("claimRefund", [h2, D.buyers[0]!.treasury, honestIds]);
  const claimed = hr.events.find((e) => e.event === "RefundClaimed");
  check("an honest treasury's refund claim is registered", !!claimed && (claimed.args.overcharge as bigint) > 0n, claimed ? `${fmtOmt(claimed.args.overcharge as bigint)} OMT` : "");
  report.drills = { pactHash: h2, washTreasury: washT };

  exitCode = checks.every((c) => c.pass) ? 0 : 1;
} catch (e) {
  console.error("\nDEMO ERROR:", e);
  check("demo ran to completion", false, String(e).slice(0, 200));
} finally {
  const passed = checks.filter((c) => c.pass).length;
  const out = {
    finishedAt: new Date().toISOString(),
    seconds: Math.round((Date.now() - t0) / 1000),
    llm: useLlm,
    passed,
    total: checks.length,
    ok: passed === checks.length && checks.length > 0,
    checks,
    ...report,
  };
  writeFileSync(join(dataDir("demo"), "report.json"), JSON.stringify(jsonSafe(out), null, 2));
  console.log(`\n${out.ok ? "DEMO PASSED" : "DEMO FAILED"}: ${passed}/${checks.length} checks in ${out.seconds}s. Report: data/demo/report.json`);
  if (keep && anvil.spawned) {
    console.log("--keep: Anvil and the indexer (http://127.0.0.1:4400/api/all) keep running. Ctrl+C to stop.");
    process.on("SIGINT", async () => {
      await anvil.stop();
      process.exit(exitCode);
    });
  } else {
    for (const s of sessions) await s.stop();
    if (indexerServer) indexerServer.close();
    await anvil.stop();
    process.exit(exitCode);
  }
}
