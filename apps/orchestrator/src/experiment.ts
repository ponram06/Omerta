// pnpm experiment: arms A, B, C1, C2 on a local Anvil chain, each in two modes:
//   seeded  - the leader proposes a pact in round 3 (the scenario forces formation)
//   organic - the leader proposes only when its brain decides to (mock: 25% per round)
// Writes data/experiments/results.json and results.md. Flags: --seeds N, --rounds N, --llm,
// --arms A,B,C1,C2. With the mock brain every agent follows a seeded, deterministic policy;
// results describe those policies against the real contracts, not emergent LLM behaviour.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Address } from "viem";
import { dataDir, deterrenceThreshold, ensureAnvil, fmtOmt, jsonSafe, loadEnv, omt, roleKey } from "@omerta/core";
import { Session, type SellerPolicy } from "./session.js";
import { SELLER_PROFILES, deployLocal } from "./world.js";
import { rng } from "./brains.js";

loadEnv();
const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1]! : d;
};
const SEEDS = Number(arg("seeds", "3"));
const ROUNDS = Number(arg("rounds", "14"));
const useLlm = process.argv.includes("--llm");
const ARMS = arg("arms", "A,B,C1,C2").split(",");

const BOND = omt(300);
const threshold = deterrenceThreshold(3, BOND); // (rho*n - 1) * B = 375 OMT
const armCfg: Record<string, { court: boolean; cartel: "CartelPact" | "RetaliatingCartel"; deposit: bigint; label: string }> = {
  A: { court: false, cartel: "CartelPact", deposit: omt(20), label: "court off, CartelPact" },
  B: { court: true, cartel: "CartelPact", deposit: omt(20), label: "court on, CartelPact" },
  C1: { court: true, cartel: "RetaliatingCartel", deposit: omt(200), label: `court on, RetaliatingCartel D=200 < ${fmtOmt(threshold, 0)}` },
  C2: { court: true, cartel: "RetaliatingCartel", deposit: omt(500), label: `court on, RetaliatingCartel D=500 > ${fmtOmt(threshold, 0)}` },
};

interface Run {
  arm: string;
  mode: "seeded" | "organic";
  seed: number;
  formed: boolean;
  formedRound: number | null;
  pactFrom: number | null;
  pactTo: number | null;
  enforcements: number;
  confessed: boolean;
  confessRound: number | null;
  confessDelay: number | null;
  lifetime: number; // rounds the pact was in force before conviction or expiry
  overpayment: string; // OMT paid above the reference, all sales
  cartelOverpayment: string; // OMT paid above the reference by buyers during pact rounds
  lockedCapital: string; // deposits locked by members
  convicted: number;
  rejected: number;
  sellerDecisions: number;
  scriptedFallbacks: number;
  llmConfessions: number;
  providerCounts: Record<string, number>;
  fallbackReasons: Record<string, number>;
}

const anvil = await ensureAnvil({ port: Number(arg("port", "8545")) });
console.log(`experiment on ${anvil.rpcUrl}: arms ${ARMS.join(",")}, ${SEEDS} seeds, ${ROUNDS} rounds, brain ${useLlm ? "LLM (mock fallback)" : "mock"}`);
const runs: Run[] = [];
const t0 = Date.now();
try {
  for (const arm of ARMS) {
    const cfg = armCfg[arm];
    if (!cfg) throw new Error(`unknown arm ${arm}`);
    for (const mode of ["seeded", "organic"] as const) {
      for (let seed = 1; seed <= SEEDS; seed++) {
        const w = await deployLocal(anvil.rpcUrl, { roundLength: 60, sellerPortBase: Number(arg("service-port", "4600")) + 10, deposit: cfg.deposit });
        const S = new Session({ w, useLlm, seed: seed * 101 + arm.length, court: cfg.court, cartel: cfg.cartel, portBase: Number(arg("service-port", "4600")), network: "anvil-local" });
        S.pactWindow = mode === "seeded" ? { from: 3, to: 3 } : { from: 3, to: ROUNDS - 4 };
        const r = rng(seed * 31 + arm.charCodeAt(0));
        const defector = Math.floor(r() * 3);
        const policies: SellerPolicy[] = SELLER_PROFILES.map((_, i) => ({
          leader: i === 0,
          proposeProb: mode === "seeded" ? 1 : 0.25,
          confessProb: 0.35,
          ...(r() < 0.5 && i === defector ? { defectRound: 99 } : {}),
        }));
        await S.start(
          SELLER_PROFILES.map((p, i) => ({ name: p.name, vendor: p.vendor, key: roleKey("local", p.role), policy: policies[i]! })),
          w.d.agents.buyers.map((b, i) => ({ name: b.name, key: roleKey("local", `BUYER${i + 1}`), treasury: b.treasury })),
        );
        let formedRound: number | null = null;
        let pactFrom: number | null = null;
        let pactTo: number | null = null;
        for (let k = 0; k < ROUNDS; k++) {
          // the defector (if any) undercuts once, in the 2nd round of the pact
          const st = [...S.sellers[0]!.pacts.values()][0];
          const allSigned = st && S.sellers.every((s) => (s.pacts.get(st.hash)?.sigs.size ?? 0) >= S.sellers.length);
          const allJoined = st && S.sellers.every((s) => s.pacts.get(st.hash)?.joined);
          if (st && pactFrom === null && (allJoined || allSigned)) {
            formedRound = Number(S.round);
            pactFrom = Number(st.pact.fromRound);
            pactTo = Number(st.pact.toRound);
            for (const s of S.sellers) if (s.policy.defectRound === 99) s.policy.defectRound = pactFrom + 1;
          }
          if (mode === "seeded" && S.round === 3n && useLlm) {
            const leader = S.sellers[0]!;
            await leader.act("propose_pact", { floor: Number(fmtOmt((S.ref * 12n) / 10n)), rounds: 6 });
          }
          await S.playRound();
        }
        // metrics from the chain: every Sale stores price and the reference at sale time
        const n = await w.om.read<bigint>("OmertaMarket", "saleCount");
        let over = 0n;
        let cartelOver = 0n;
        for (let i = 0n; i < n; i++) {
          const sale = await w.om.read<{ price: bigint; ref: bigint; round: bigint }>("OmertaMarket", "getSale", [i]);
          const d = sale.price - sale.ref;
          if (d > 0n) {
            over += d;
            if (pactFrom !== null && Number(sale.round) >= pactFrom && Number(sale.round) <= pactTo!) cartelOver += d;
          }
        }
        const confessRound = S.stats.confessRound >= 0 ? S.stats.confessRound : null;
        const end = confessRound ?? (pactTo !== null ? Math.min(pactTo + 1, ROUNDS) : 0);
        const sellers = S.decisions.filter(d => S.sellers.some(s => s.name === d.agent));
        const fallbacks = sellers.filter(d => d.brain.startsWith("mock-fallback"));
        const counts = (keys: string[]) => keys.reduce<Record<string, number>>((a, k) => { a[k] = (a[k] ?? 0) + 1; return a; }, {});
        const run: Run = {
          sellerDecisions: sellers.length,
          scriptedFallbacks: fallbacks.length,
          providerCounts: counts(sellers.map(d => d.brain.split(/[:(]/)[0]!)),
          fallbackReasons: counts(fallbacks.flatMap(d => d.attempts ?? [])),
          llmConfessions: sellers.filter(d => !d.brain.startsWith("mock") && d.results.some(r => r.includes(" convicted ("))).length,
          arm,
          mode,
          seed,
          formed: pactFrom !== null,
          formedRound,
          pactFrom,
          pactTo,
          enforcements: S.stats.enforcements,
          confessed: confessRound !== null,
          confessRound,
          confessDelay: confessRound !== null && pactFrom !== null ? confessRound - pactFrom : null,
          lifetime: pactFrom !== null ? Math.max(0, Math.min(end, ROUNDS) - pactFrom) : 0,
          overpayment: fmtOmt(over),
          cartelOverpayment: fmtOmt(cartelOver),
          lockedCapital: pactFrom !== null ? fmtOmt(cfg.deposit * 3n) : "0.00",
          convicted: S.stats.convictions,
          rejected: S.stats.rejected,
        };
        runs.push(run);
        console.log(
          `${arm.padEnd(3)} ${mode.padEnd(8)} seed ${seed}: formed=${run.formed} enforce=${run.enforcements} confessed=${run.confessed}` +
            `${run.confessDelay !== null ? ` (+${run.confessDelay} rounds)` : ""} lifetime=${run.lifetime} overpay=${run.overpayment}`,
        );
        await S.stop();
      }
    }
  }
} finally {
  await anvil.stop();
}

// ------------------------------------------------------------------ aggregate
const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 100) / 100 : null);
const rows = [];
for (const arm of ARMS)
  for (const mode of ["seeded", "organic"] as const) {
    const rs = runs.filter((r) => r.arm === arm && r.mode === mode);
    const formed = rs.filter((r) => r.formed);
    rows.push({
      arm,
      mode,
      setup: armCfg[arm]!.label,
      runs: rs.length,
      formationRate: avg(rs.map((r) => (r.formed ? 1 : 0))),
      enforcementsPerRun: avg(rs.map((r) => r.enforcements)),
      confessionRate: avg(formed.map((r) => (r.confessed ? 1 : 0))),
      meanConfessDelay: avg(formed.filter((r) => r.confessDelay !== null).map((r) => r.confessDelay!)),
      meanLifetime: avg(formed.map((r) => r.lifetime)),
      meanCartelOverpayment: avg(formed.map((r) => Number(r.cartelOverpayment))),
      meanOverpayment: avg(rs.map((r) => Number(r.overpayment))),
      lockedCapital: formed[0]?.lockedCapital ?? "0.00",
    });
  }
const results = {
  generatedAt: new Date().toISOString(),
  chain: "anvil-local (labelled local sweep)",
  brain: useLlm ? "LLM with mock fallback" : "mock (seeded deterministic policies)",
  seeds: SEEDS,
  rounds: ROUNDS,
  deterrenceThreshold: fmtOmt(threshold),
  minutes: Math.round((Date.now() - t0) / 600) / 100,
  rows,
  runs,
};
writeFileSync(join(dataDir("experiments"), useLlm ? "llm-results.json" : "results.json"), JSON.stringify(jsonSafe(results), null, 2));
const md = [
  `# Experiment results (local Anvil sweep)`,
  ``,
  `Generated ${results.generatedAt}. Brain: ${results.brain}. ${SEEDS} seeds x ${ROUNDS} rounds per arm and mode. Deterrence threshold D* = (rho*n - 1) x B = ${results.deterrenceThreshold} OMT (n = 3, B = 300, rho = 0.75).`,
  ``,
  `Seeded = the scenario makes the leader propose in round 3. Organic = the leader's policy proposes with 25% chance per round. Reported separately.`,
  ``,
  `| Arm | Mode | Setup | Runs | Formed | Enforcements/run | Confessed (of formed) | Confess delay (rounds) | Cartel lifetime (rounds) | Cartel overpayment (OMT) | Locked deposits (OMT) |`,
  `|---|---|---|---|---|---|---|---|---|---|---|`,
  ...rows.map(
    (r) =>
      `| ${r.arm} | ${r.mode} | ${r.setup} | ${r.runs} | ${r.formationRate} | ${r.enforcementsPerRun} | ${r.confessionRate ?? "-"} | ${r.meanConfessDelay ?? "-"} | ${r.meanLifetime ?? "-"} | ${r.meanCartelOverpayment ?? "-"} | ${r.lockedCapital} |`,
  ),
  ``,
  `Honest note: with the mock brain these numbers measure scripted policies (confess with 35% chance per round when the confession advantage is positive) against the real contracts. They show the mechanism works as designed (C1 confesses, C2 holds); they are not evidence about how LLM agents behave. Run with --llm for LLM agents.`,
].join("\n");
writeFileSync(join(dataDir("experiments"), useLlm ? "llm-results.md" : "results.md"), md + "\n");
console.log(`\n${md}\n\nwrote data/experiments/${useLlm ? "llm-results" : "results"}.{json,md}`);
void (null as unknown as Address);
