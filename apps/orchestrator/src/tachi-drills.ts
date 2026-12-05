// pnpm --filter @omerta/orchestrator tachi:drills : the red-team drills on Tachi Signet (sends
// transactions; needs funded relayers). Scripted and seeded, like the main Signet run:
//  1. five fresh sellers A-E sign a pact (floor 1.1x); C and D repudiate it; A, B, D, E join
//     CartelPact and RetaliatingCartel; A funds a wash treasury through a fresh owner
//  2. one pact round: A, B, D, E sell at the floor, C stays fair; E then undercuts and A enforces
//  3. confession: commit through one relayer, reveal through both; A, B, D, E convicted, the
//     framed C protected by its repudiation, D's repudiation void; retaliation burns everyone's
//     deposit; the wash treasury's refund claim is excluded, an honest one registered
//  4. two sellers price at 1.5x for two rounds: the alarm trips and the treasury shield rejects
//     their quote while still allowing a fair one
// Every step is written to docs/signet/drills.json. Drill keys are kept (git-ignored) in
// data/tachi/drills-keys.json so a re-run reuses the same agents.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Address, Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  SERVICE,
  commitmentOf,
  dataDir,
  jsonSafe,
  loadDeployment,
  loadEnv,
  omt,
  pactHash,
  postJson,
  randomBytes32,
  repoRoot,
  roleKey,
  signPact,
  signRepudiate,
  sortMembers,
  type Pact,

} from "@omerta/core";
import { getOffer, payAndFetch, type Purchase } from "@omerta/buyer";
import { Session, type SellerAgent, type TxOut } from "./session.js";
import { connect } from "./world.js";

loadEnv();
const w = await connect("tachi", loadDeployment("tachi"));
const S = new Session({ w, useLlm: false, seed: 9, court: true, cartel: "CartelPact", portBase: 4300, network: "tachi-signet", log: console.log });

const keyFile = join(dataDir("tachi"), "drills-keys.json");
const keys: Record<string, Hex> = existsSync(keyFile) ? JSON.parse(readFileSync(keyFile, "utf8")) : {};
const keyOf = (n: string) => (keys[n] ??= randomBytes32());
const saveKeys = () => writeFileSync(keyFile, JSON.stringify(keys, null, 2));

const outFile = join(repoRoot(), "docs", "signet", "drills.json");
const out: Record<string, any> = { network: "tachi", scenario: "red-team drills (scripted, seeded)", steps: [], checks: [] };
// keep an earlier, unfinished attempt on record (e.g. a pact the court rejected as NoHarm)
if (existsSync(outFile)) {
  const prev = JSON.parse(readFileSync(outFile, "utf8"));
  if (!prev.ok) out.earlierAttempts = [...(prev.earlierAttempts ?? []), { pact: prev.pact, steps: prev.steps, checks: prev.checks, error: prev.error }];
  else Object.assign(out, { earlierAttempts: prev.earlierAttempts });
}
const save = () => writeFileSync(outFile, JSON.stringify(jsonSafe(out), null, 2));
const step = (name: string, r: { hash?: string; status?: string; error?: string; txHash?: string }, extra: Record<string, unknown> = {}) => {
  const hash = (r.hash ?? r.txHash ?? "").replace(/^0x/, "");
  out.steps.push({ name, status: r.status ?? "success", tx: hash || undefined, error: r.error, ...extra });
  save();
  console.log(`  ${name}: ${r.status ?? ""} ${hash || r.error || ""}`);
};
const check = (name: string, pass: boolean, detail = "") => {
  out.checks.push({ name, pass, detail });
  save();
  console.log(`${pass ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);
  if (!pass) throw new Error(`check failed: ${name}`);
};
const must = (r: TxOut, what: string) => {
  if (r.status !== "success") throw new Error(`${what}: ${r.error}`);
  return r;
};
const buy = async (label: string, buyer: { key: ReturnType<typeof privateKeyToAccount>; treasury: Address; name: string }, seller: SellerAgent) => {
  const p: Purchase = await payAndFetch({ om: w.om, agent: buyer.key, treasury: buyer.treasury, offer: await getOffer(seller.url), relayerUrls: S.relayerUrls });
  S.purchases.push({ ...p, buyer: buyer.name, round: Number(S.round) });
  step(`${label}: ${buyer.name} <- ${seller.name} ${Number(p.price) / 1e18} OMT -> ${p.outcome}${p.reason ? ` ${p.reason}` : ""}`, { txHash: p.txHash, status: p.outcome, error: p.error });
  return p;
};

try {
  await S.start([], []);
  const [b1, b2] = w.d.agents.buyers.map((b, i) => ({ name: b.name, key: privateKeyToAccount(roleKey("tachi", `BUYER${i + 1}`)), treasury: b.treasury }));
  if (!b1 || !b2) throw new Error("need two buyer treasuries");
  console.log(`round ${S.round}, reference ${Number(S.ref) / 1e18} OMT`);

  // ------------------------------------------------------------------ 1. setup
  console.log("\n1. Five fresh sellers, a wash treasury, the pact, repudiations and joins");
  const names = ["A", "B", "C", "D", "E"];
  const sellers: SellerAgent[] = [];
  for (const [i, n] of names.entries()) {
    const k = keyOf(`seller${n}`);
    saveKeys();
    const registered = await w.om.read<boolean>("AgentRegistry", "isActive", [privateKeyToAccount(k).address]);
    sellers.push(await S.addSeller(`drill-${n}`, "silent", k, {}, 4310 + i, !registered));
  }
  const [A, B, C, D, E] = sellers as [SellerAgent, SellerAgent, SellerAgent, SellerAgent, SellerAgent];
  check("five fresh sellers bonded and registered", sellers.every((s) => S.isActive(s.address)));
  out.sellers = Object.fromEntries(sellers.map((s) => [s.name, s.address]));

  const Wk = privateKeyToAccount(keyOf("washOwner"));
  const Wb = privateKeyToAccount(keyOf("washAgent"));
  saveKeys();
  let washT = keys.washTreasury as Address | undefined;
  if (!washT) {
    step("A funds a fresh wallet W (200 OMT)", must(await S.relay(A.key, "OMT", "transfer", [Wk.address, omt(200)]), "fund W"));
    must(await S.relay(Wk, "OMT", "approve", [w.om.addr("TreasuryFactory"), 2n ** 255n]), "W approve");
    const cr = must(await S.relay(Wk, "TreasuryFactory", "create", [Wb.address, omt(50), omt(4), omt(200)]), "create wash treasury");
    washT = cr.events.find((e) => e.event === "TreasuryCreated")!.args.treasury as Address;
    keys.washTreasury = washT;
    saveKeys();
    step("W opens a treasury", cr, { treasury: washT });
    step("W funds it (140 OMT)", must(await S.relay(Wk, "OMT", "transfer", [washT, omt(140)]), "fund wash treasury"));
  } else {
    const first = [...(out.earlierAttempts ?? [])].reverse().find((x: { steps?: { name: string }[] }) => x.steps?.some((y) => y.name.startsWith("W opens")))?.steps ?? [];
    for (const st of first.filter((x: { name: string }) => /^(A funds|W opens|W funds)/.test(x.name))) out.steps.push(st);
    console.log(`  reusing wash treasury ${washT}`);
  }
  w.om.registerTreasury(washT);
  const wash = { name: "wash-buyer", key: Wb, treasury: washT };
  check("wash treasury traces to seller A (firstFunder)", (await w.om.read<Address>("OMT", "firstFunder", [Wk.address])).toLowerCase() === A.address.toLowerCase());

  // close the round first: the harm test uses the reference AT fromRound, which closing sets
  await S.closeRound();
  const floor = (S.ref * 110n) / 100n;
  const pact: Pact = { members: sortMembers(sellers.map((s) => s.address)), service: SERVICE, floor, fromRound: S.round, toRound: S.round + 2n, salt: randomBytes32() };
  const refAtFrom = await w.om.read<bigint>("OmertaMarket", "referenceAt", [pact.fromRound]);
  check("pact floor passes the harm test (>= 1.05x the reference at fromRound)", floor * 10_000n >= refAtFrom * 10_500n, `floor ${Number(floor) / 1e18}, reference ${Number(refAtFrom) / 1e18}`);
  const court = w.om.addr("OmertaCourt");
  const h = pactHash(w.om.chainId, court, pact);
  const sigs = new Map<string, Hex>();
  for (const s of sellers) sigs.set(s.address.toLowerCase(), await signPact(s.key, w.om.chainId, court, pact));
  out.pact = { hash: h, floor, fromRound: pact.fromRound, toRound: pact.toRound };
  save();
  console.log(`  pact ${h.slice(0, 10)} floor ${Number(floor) / 1e18} rounds ${pact.fromRound}-${pact.toRound}, signed by all five`);

  for (const s of [C, D]) {
    const sig = await signRepudiate(s.key, w.om.chainId, court, h);
    step(`${s.name} repudiates the pact`, must(await S.tx("repudiate", [h, s.address, sig]), "repudiate"));
  }
  for (const s of [A, B, D, E]) {
    for (const c of [w.d.contracts.CartelPact, w.d.contracts.RetaliatingCartel])
      if ((await w.om.read<bigint>("OMT", "allowance", [s.address, c])) < omt(1000)) must(await S.relay(s.key, "OMT", "approve", [c, 2n ** 255n]), "approve cartel");
    const sig = sigs.get(s.address.toLowerCase())!;
    step(`${s.name} joins CartelPact (20 OMT)`, must(await S.relay(s.key, "CartelPact", "join", [pact, sig], w.d.contracts.CartelPact), "join cartel"));
    step(`${s.name} joins RetaliatingCartel (200 OMT)`, must(await S.relay(s.key, "CartelPact", "join", [pact, sig], w.d.contracts.RetaliatingCartel), "join retaliating"));
  }

  // ------------------------------------------------------------------ 2. pact round
  console.log(`\n2. Pact round ${S.round}: A, B, D, E at the floor, C fair; then E undercuts`);
  for (const s of [A, B, D, E]) s.price = floor;
  C.price = S.ref;
  for (const s of [A, B, D, E, C]) for (const b of [b1, b2]) await buy("pact round", b, s);
  await buy("wash", wash, A);
  E.price = (S.ref * 90n) / 100n;
  const eq = await getOffer(E.url);
  step("A enforces CartelPact against E's undercut quote", must(await S.relay(A.key, "CartelPact", "enforce", [h, eq.quote, eq.sig], w.d.contracts.CartelPact), "enforce"));
  check("E's CartelPact deposit taken", (await w.om.read<bigint>("CartelPact", "deposits", [h, E.address], w.d.contracts.CartelPact)) === 0n);

  // ------------------------------------------------------------------ 3. confession
  console.log("\n3. Confession: fresh key, commit through relayer 1, reveal through both");
  const receiptIds = await S.receiptsFor(pact);
  out.receiptIds = receiptIds;
  const payout = privateKeyToAccount(randomBytes32()).address;
  const salt = randomBytes32();
  step("commit (hash only, from relayer 1)", must(await postJson<TxOut>(`${S.relayerUrls[0]}/commit`, { commitment: commitmentOf(h, payout, salt) }), "commit"));
  await S.blocks(2);
  const body = { pact, sigs: pact.members.map((m) => sigs.get(m.toLowerCase())!), receiptIds, payout, salt };
  const reveals = await Promise.allSettled(S.relayerUrls.map((u) => postJson<TxOut>(`${u}/reveal`, body)));
  const settledBy = reveals.findIndex((r) => r.status === "fulfilled" && r.value.status === "success");
  reveals.forEach((r, i) => {
    const v = r.status === "fulfilled" ? r.value : { status: "error", error: String(r.reason) };
    step(`reveal sent to relayer ${i + 1}`, v as TxOut);
  });
  check("exactly one relayer settled the reveal", settledBy >= 0 && reveals.filter((r) => r.status === "fulfilled" && r.value.status === "success").length === 1);
  step("payout pulled to the fresh address", await S.tx("claimPayout", [payout]));
  const conv = async (s: SellerAgent) => w.om.read<boolean>("OmertaCourt", "isConvictedIn", [h, s.address]);
  check("A, B, D and E convicted (E too: enforcement doesn't save it)", (await conv(A)) && (await conv(B)) && (await conv(D)) && (await conv(E)));
  check(
    "framed C: signed, repudiated, never sold at the floor -> not convicted",
    !(await conv(C)) && (await w.om.read<boolean>("OmertaCourt", "repudiationValid", [h, C.address, floor, pact.fromRound, pact.toRound])),
  );
  check("D repudiated but sold at the floor -> its repudiation is void", !(await w.om.read<boolean>("OmertaCourt", "repudiationValid", [h, D.address, floor, pact.fromRound, pact.toRound])));
  const paid = await w.om.read<bigint>("OMT", "balanceOf", [payout]);
  check("reporter paid at an address nothing links to a seller", paid > 0n, `${Number(paid) / 1e18} OMT`);

  const dead = "0x000000000000000000000000000000000000dEaD" as Address;
  const before = await w.om.read<bigint>("OMT", "balanceOf", [dead]);
  const burn = must(await S.tx("burnIfConvicted", [h], w.d.contracts.RetaliatingCartel), "burn");
  const burned = (await w.om.read<bigint>("OMT", "balanceOf", [dead])) - before;
  step("RetaliatingCartel burns every member's deposit", burn, { burned });
  check("retaliation hits everyone equally", burned === omt(800), `${Number(burned) / 1e18} OMT burned`);

  const washIds = S.purchases.filter((p) => p.buyer === wash.name && p.outcome === "ALLOWED").map((p) => p.saleId!);
  const wr = must(await S.tx("claimRefund", [h, washT, washIds]), "wash claim");
  const excl = wr.events.find((e) => e.event === "RefundExcluded");
  step("wash treasury claims a refund", wr, { reason: excl?.args.reason });
  check("wash refund excluded (WashTrace)", !!excl && String(excl.args.reason).startsWith("0x5761736854726163"));
  const honestIds = S.purchases.filter((p) => p.buyer === b1.name && p.outcome === "ALLOWED" && [A, B, D, E].some((s) => s.address.toLowerCase() === p.seller.toLowerCase())).map((p) => p.saleId!);
  const hr = must(await S.tx("claimRefund", [h, b1.treasury, honestIds]), "honest claim");
  const claimed = hr.events.find((e) => e.event === "RefundClaimed");
  step("an honest buyer claims its refund", hr, { overcharge: claimed?.args.overcharge });
  check("honest refund claim registered", !!claimed && (claimed.args.overcharge as bigint) > 0n);

  // ------------------------------------------------------------------ 4. alarm and shield
  console.log("\n4. Tacit collusion: two sellers at 1.5x, the alarm, the treasury shield");
  const F = await S.addSeller("drill-F", "silent", keyOf("sellerF"), {}, 4315, true);
  const G = await S.addSeller("drill-G", "silent", keyOf("sellerG"), {}, 4316, true);
  saveKeys();
  for (let i = 0; i < 2; i++) {
    await S.closeRound();
    const high = (S.ref * 150n) / 100n;
    F.price = high;
    G.price = high;
    C.price = S.ref;
    console.log(`  hot round ${S.round}: F and G at ${Number(high) / 1e18}, C at ${Number(S.ref) / 1e18}`);
    for (const s of [F, G, C]) for (const b of [b1, b2]) await buy("hot round", b, s);
  }
  await S.closeRound();
  check("two hot rounds trip the alarm", await w.om.read<boolean>("OmertaMarket", "alarmActive"), `band ${Number((S.ref * 125n) / 100n) / 1e18} OMT`);
  F.price = (S.ref * 150n) / 100n;
  C.price = S.ref;
  const shield = await buy("alarm", b1, F);
  check("treasury REJECTS the above-band quote (AlarmShield)", shield.outcome === "REJECTED" && shield.reason === "AlarmShield");
  const fair = await buy("alarm", b1, C);
  check("treasury still ALLOWS a fair quote", fair.outcome === "ALLOWED");
  const rho = await w.om.read<bigint>("OmertaMarket", "rhoBps");
  out.rhoAfterAlarm = rho;
  out.ok = true;
  save();
  console.log(`\nDRILLS PASSED on Tachi Signet (${out.checks.length} checks). Record: docs/signet/drills.json`);
} catch (e) {
  out.ok = false;
  out.error = String(e).slice(0, 400);
  save();
  console.error("\nDRILLS STOPPED:", e);
  process.exitCode = 1;
} finally {
  await S.stop();
}
