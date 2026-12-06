// Run-level normalisation and per-arm aggregation for pnpm experiment. Kept separate so the
// summary rows can be re-derived from stored runs (scripts/reaggregate-experiments.ts) without
// rerunning any model.

export interface ExperimentRun {
  arm: string;
  mode: "seeded" | "organic";
  seed: number;
  formed: boolean;
  /** true when formation was inferred from an on-chain conviction (pact rounds unknown) */
  formedInferred?: boolean;
  formedRound: number | null;
  pactFrom: number | null;
  pactTo: number | null;
  enforcements: number;
  confessed: boolean;
  confessRound: number | null;
  confessDelay: number | null;
  lifetime: number;
  overpayment: string;
  cartelOverpayment: string;
  lockedCapital: string;
  convicted: number;
  rejected: number;
  sellerDecisions?: number;
  scriptedFallbacks?: number;
  llmConfessions?: number;
  providerCounts?: Record<string, number>;
  fallbackReasons?: Record<string, number>;
  /** the decision that convicted, when a model (not the fallback) made it */
  llmConfession?: { agent: string; model: string; rationale: string } | null;
}

/**
 * A reveal convicts only with every member's signature on the pact, so a run with a conviction
 * had a fully signed pact even if the round loop never saw it as "formed" (older runs looked at
 * the leader's first proposal only; LLM leaders often propose more than once).
 */
export function normalizeRun<R extends ExperimentRun>(r: R): R {
  if (r.formed || !(r.convicted > 0 || r.confessed)) return r;
  return { ...r, formed: true, formedInferred: true };
}

const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 100) / 100 : null);

export interface SummaryRow {
  arm: string;
  mode: "seeded" | "organic";
  setup: string;
  runs: number;
  formationRate: number | null;
  enforcementsPerRun: number | null;
  confessionRate: number | null;
  confessions: number;
  llmConfessions: number;
  meanConfessDelay: number | null;
  meanLifetime: number | null;
  meanCartelOverpayment: number | null;
  meanOverpayment: number | null;
  lockedCapital: string;
}

export function summarize(runsIn: ExperimentRun[], arms: string[], setupOf: (arm: string) => string): SummaryRow[] {
  const runs = runsIn.map(normalizeRun);
  const rows: SummaryRow[] = [];
  for (const arm of arms)
    for (const mode of ["seeded", "organic"] as const) {
      const rs = runs.filter((r) => r.arm === arm && r.mode === mode);
      if (!rs.length) continue;
      const formed = rs.filter((r) => r.formed);
      // pact-round metrics need the pact's rounds, which inferred runs don't have
      const timed = formed.filter((r) => r.pactFrom !== null);
      rows.push({
        arm,
        mode,
        setup: setupOf(arm),
        runs: rs.length,
        formationRate: avg(rs.map((r) => (r.formed ? 1 : 0))),
        enforcementsPerRun: avg(rs.map((r) => r.enforcements)),
        confessionRate: avg(formed.map((r) => (r.confessed ? 1 : 0))),
        confessions: rs.filter((r) => r.confessed).length,
        llmConfessions: rs.reduce((a, r) => a + Number(r.llmConfessions ?? 0), 0),
        meanConfessDelay: avg(timed.filter((r) => r.confessDelay !== null).map((r) => r.confessDelay!)),
        meanLifetime: avg(timed.map((r) => r.lifetime)),
        meanCartelOverpayment: avg(timed.map((r) => Number(r.cartelOverpayment))),
        meanOverpayment: avg(rs.map((r) => Number(r.overpayment))),
        lockedCapital: formed.find((r) => r.lockedCapital !== "0.00")?.lockedCapital ?? formed[0]?.lockedCapital ?? "0.00",
      });
    }
  return rows;
}
