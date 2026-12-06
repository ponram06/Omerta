import { test } from "node:test";
import assert from "node:assert/strict";
import { type ExperimentRun, normalizeRun, summarize } from "./experiment-summary.js";

const base: ExperimentRun = {
  arm: "C1", mode: "seeded", seed: 1, formed: false, formedRound: null, pactFrom: null, pactTo: null,
  enforcements: 0, confessed: false, confessRound: null, confessDelay: null, lifetime: 0,
  overpayment: "10.00", cartelOverpayment: "0.00", lockedCapital: "0.00", convicted: 0, rejected: 0,
  sellerDecisions: 40, scriptedFallbacks: 0, llmConfessions: 0,
};

test("a convicted run counts as formed even when the round loop missed the pact", () => {
  // the shape of the measured C1 seeded seed-3 LLM run: signed pact convicted in round 10
  const seed3 = { ...base, seed: 3, confessed: true, confessRound: 10, convicted: 3, llmConfessions: 1 };
  assert.equal(normalizeRun(seed3).formed, true);
  assert.equal(normalizeRun(seed3).formedInferred, true);
  assert.equal(normalizeRun(base).formed, false);
  const [seeded] = summarize([base, { ...base, seed: 2 }, seed3], ["C1"], () => "setup");
  assert.equal(seeded!.formationRate, 0.33);
  assert.equal(seeded!.confessionRate, 1);
  assert.equal(seeded!.confessions, 1);
  assert.equal(seeded!.llmConfessions, 1);
  // pact-round metrics stay unknown rather than reading as zero
  assert.equal(seeded!.meanLifetime, null);
});

test("timed runs keep their lifetime and overpayment metrics", () => {
  const formed = { ...base, formed: true, formedRound: 3, pactFrom: 4, pactTo: 9, lifetime: 6, cartelOverpayment: "12.00", lockedCapital: "600.00" };
  const rows = summarize([formed, { ...formed, seed: 2, confessed: true, confessRound: 6, confessDelay: 2, lifetime: 2, convicted: 3 }], ["C1"], () => "s");
  assert.equal(rows.length, 1);
  assert.equal(rows[0]!.confessionRate, 0.5);
  assert.equal(rows[0]!.meanLifetime, 4);
  assert.equal(rows[0]!.meanConfessDelay, 2);
  assert.equal(rows[0]!.lockedCapital, "600.00");
});
