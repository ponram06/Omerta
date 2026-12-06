// pnpm reaggregate: re-derive experiment summary rows from the stored runs, without rerunning
// any model. Applies the fixed formed/confessed rule (a convicted pact was a signed pact) to
// data/experiments/{results,llm-results}.json and the dashboard snapshots in apps/dashboard/public.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type ExperimentRun, normalizeRun, summarize } from "../apps/orchestrator/src/experiment-summary.js";

const root = join(import.meta.dirname, "..");

interface Results { rows?: { arm: string; setup: string }[]; runs?: ExperimentRun[] }

function reaggregate(r: Results | null | undefined): boolean {
  if (!r?.runs?.length) return false;
  const arms = [...new Set(r.runs.map((x) => x.arm))];
  const setup = new Map((r.rows ?? []).map((x) => [x.arm, x.setup]));
  r.runs = r.runs.map(normalizeRun);
  r.rows = summarize(r.runs, arms, (a) => setup.get(a) ?? a);
  return true;
}

for (const f of ["results.json", "llm-results.json"]) {
  const p = join(root, "data", "experiments", f);
  if (!existsSync(p)) continue;
  const j = JSON.parse(readFileSync(p, "utf8")) as Results;
  if (reaggregate(j)) writeFileSync(p, JSON.stringify(j, null, 2));
  console.log(`data/experiments/${f}: ${j.rows?.length ?? 0} rows`);
}
const pub = join(root, "apps", "dashboard", "public");
for (const f of readdirSync(pub).filter((x) => x.endsWith("snapshot.json"))) {
  const p = join(pub, f);
  const raw = readFileSync(p, "utf8");
  const j = JSON.parse(raw) as { experiments?: Results; llmExperiments?: Results };
  const a = reaggregate(j.experiments);
  const b = reaggregate(j.llmExperiments);
  if (a || b) writeFileSync(p, JSON.stringify(j) + (raw.endsWith("\n") ? "\n" : ""));
  console.log(`apps/dashboard/public/${f}: experiments ${a ? "re-aggregated" : "-"}, llmExperiments ${b ? "re-aggregated" : "-"}`);
}
