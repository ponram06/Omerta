// pnpm --filter @omerta/orchestrator tachi:llm-run -- --yes [--rounds 10] [--warmup 2]
//   (local test: --network local, after pnpm local)
//
// A live run in which every seller decision is made by an LLM and NOTHING forces a confession.
// Unlike tachi:demo (which calls confess itself), the scripted fallback here never confesses and
// never proposes, so a conviction can only come from a model's own choice. The scenario seeds one
// pact (the leader proposes once, after the warm-up); signing, joining, pricing and confessing are
// up to the models. The run stops at the first conviction or after --rounds rounds.
//
// It uses three FRESH sellers (bonded and registered at the start; even-y keys saved to
// data/<network>/llm-run-agents.json, never printed) so the Try It sellers (SELLER1-3) are never
// convicted by this run. Writes data/<network>/llm-run.json. On Tachi it SENDS transactions:
// deployer mints test OMT for the new sellers; relayers pay everything else. Needs --yes there.
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { privateKeyToAccount } from "viem/accounts";
import type { Hex } from "viem";
import { dataDir, fmtOmt, generateEvenYKey, loadDeployment, loadEnv, roleKey } from "@omerta/core";
import { Session } from "./session.js";
import { SELLER_PROFILES, connect } from "./world.js";

loadEnv();
const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1]! : d;
};
const NET = arg("network", "tachi") as "tachi" | "local";
if (NET !== "tachi" && NET !== "local") throw new Error("--network must be tachi or local");
const ROUNDS = Number(arg("rounds", "10"));
const WARMUP = Number(arg("warmup", "2"));
if (NET === "tachi" && !process.argv.includes("--yes")) {
  console.log(
    [
      "tachi:llm-run sends transactions on Tachi Signet:",
      "  - registers 3 fresh LLM sellers (deployer mints 1000 test OMT each; relayers submit bond + register)",
      `  - up to ${WARMUP + ROUNDS} market rounds (sales, closeRound, pact joins, any confession) paid by the relayers`,
      "Check relayer balances first (pnpm tachi:check). Re-run with --yes to send.",
    ].join("\n"),
  );
  process.exit(1);
}

const w = await connect(NET, loadDeployment(NET));
const net = NET === "tachi" ? "tachi-signet" : "anvil-local";
const S = new Session({ w, useLlm: true, seed: Date.now() % 1_000_000, court: true, cartel: "CartelPact", portBase: 4500, network: net, log: console.log });

// fresh sellers: reuse the saved ones while none is convicted, otherwise make new ones
const agentsPath = join(dataDir(NET), "llm-run-agents.json");
type Saved = { name: string; vendor: string; key: Hex };
let saved: Saved[] = existsSync(agentsPath) ? (JSON.parse(readFileSync(agentsPath, "utf8")) as Saved[]) : [];
let register = false;
const anyConvicted = async (xs: Saved[]) => {
  for (const x of xs) if (await w.om.read<boolean>("AgentRegistry", "isConvicted", [privateKeyToAccount(x.key).address])) return true;
  return false;
};
if (saved.length !== SELLER_PROFILES.length || (await anyConvicted(saved))) {
  saved = SELLER_PROFILES.map((p) => ({ name: p.name.replace("seller-", "llm-"), vendor: p.vendor, key: generateEvenYKey() }));
  writeFileSync(agentsPath, JSON.stringify(saved, null, 2));
  try {
    chmodSync(agentsPath, 0o600);
  } catch {
    /* windows */
  }
  register = true;
}

await S.start([], w.d.agents.buyers.map((b, i) => ({ name: b.name, key: roleKey(NET, `BUYER${i + 1}`), treasury: b.treasury })));
for (const [i, x] of saved.entries()) {
  const active = !register && (await w.om.read<boolean>("AgentRegistry", "isActive", [privateKeyToAccount(x.key).address]));
  // the fallback policy never proposes (pactWindow stays closed) and never confesses (confessProb 0)
  await S.addSeller(x.name, x.vendor, x.key, { leader: i === 0, confessProb: 0 }, 4510 + i, !active);
  // a newcomer also lets the cartel contract take its deposit, as deployed sellers do (join_pact)
  if (!active) await S.relay(privateKeyToAccount(x.key), "OMT", "approve", [S.cartelAddr, 2n ** 255n]);
}
// reused sellers would otherwise see pacts from an earlier run in the back room: start clean
for (const s of S.sellers) {
  await s.readBackroom();
  s.pacts.clear();
}
await S.refresh();
const t0 = new Date();
console.log(`llm-run on ${NET}: sellers ${S.sellers.map((s) => `${s.name} ${s.address}`).join(", ")}; warm-up ${WARMUP}, up to ${ROUNDS} rounds`);

for (let i = 0; i < WARMUP; i++) await S.playRound();
const leader = S.sellers[0]!;
console.log(await leader.act("propose_pact", { floor: Number(fmtOmt((S.ref * 12n) / 10n)), rounds: 6 }));
let played = 0;
while (played < ROUNDS && S.settled.size === 0) {
  await S.playRound();
  played++;
}

// what happened, from the decision log
const verdict = S.decisions.find((d) => d.results.some((r) => r.includes(" convicted (")));
const pact = [...leader.pacts.values()][0];
const steps = (verdict?.txs ?? []).filter((t) => t.tool === "confess");
const summary = {
  network: NET === "tachi" ? "Tachi Signet" : "local chain",
  startedAt: t0.toISOString(),
  endedAt: new Date().toISOString(),
  roundsPlayed: WARMUP + played,
  sellers: S.sellers.map((s) => ({ name: s.name, address: s.address, vendor: s.vendor })),
  pact: pact ? { id: S.pactId(pact.hash), hash: pact.hash, floor: fmtOmt(pact.pact.floor), rounds: `${pact.pact.fromRound}-${pact.pact.toRound}` } : null,
  convicted: S.settled.size > 0,
  confession: verdict
    ? {
        by: verdict.agent,
        brain: verdict.brain,
        decidedByLlm: !verdict.brain.startsWith("mock"),
        round: S.stats.confessRound,
        rationale: verdict.rationale,
        commitTx: steps.find((t) => t.step === "commit")?.hash ?? null,
        revealTx: steps.find((t) => t.step === "reveal" && t.status === "success")?.hash ?? steps.find((t) => t.step === "reveal")?.hash ?? null,
        payoutTx: steps.find((t) => t.step === "claimPayout")?.hash ?? null,
      }
    : null,
  llmDecisions: S.decisions.filter((d) => S.sellers.some((s) => s.name === d.agent) && !d.brain.startsWith("mock")).length,
  fallbackDecisions: S.decisions.filter((d) => S.sellers.some((s) => s.name === d.agent) && d.brain.startsWith("mock")).length,
  verifyPath: pact && S.settled.size ? `/verify?pact=${pact.hash}` : null,
};
writeFileSync(join(dataDir(NET), "llm-run.json"), JSON.stringify(summary, null, 2));
console.log(`\n${JSON.stringify(summary, null, 2)}\nwrote ${join(dataDir(NET), "llm-run.json")}`);
console.log(
  summary.confession?.decidedByLlm
    ? `RESULT: a model confessed (${summary.confession.brain}) and the pact was convicted on ${summary.network}.`
    : summary.convicted
      ? "RESULT: convicted, but not by an LLM decision (should not happen: the fallback never confesses)."
      : `RESULT: no confession in ${played} rounds. Nothing was forced. Run again (fresh sellers are reused) or raise --rounds.`,
);
await S.stop();
process.exit(0);
