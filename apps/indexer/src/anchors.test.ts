import { test } from "node:test";
import assert from "node:assert/strict";
import { checkFinality } from "@omerta/core";
import { courtFinality, recheckAfterMs } from "./index.js";

const H = "ed471f5548c43962d3abe0ca96b6b45f690a21d4a20f37c4f5880b39dcc0085f";
const L1 = "0417e7053e1aea7d6e21cd0482b46570c652cacb6d63c32424e941577df62b17";
const ev = [{ event: "PactConvicted", txHash: H }, { event: "Sold", txHash: "f".repeat(64) }];

/** tachi_txStatus as Tachi Signet answers it (shape measured on 6 Dec). */
function status(finality: string, extra: Record<string, unknown> = {}) {
  return Response.json({ tx_hash: H, finality, code: 0, height: 2095352, ...extra });
}

test("checkFinality reads each tachi_txStatus state", async (t) => {
  for (const f of ["committed", "epoch_closed", "not_found", "failed", "mempool"]) {
    t.mock.method(globalThis, "fetch", async (u: URL) => {
      assert.equal(u.searchParams.get("hash"), H); // the RPC rejects any other parameter name
      return status(f);
    });
    assert.deepEqual(await checkFinality(H), { stage: f });
    t.mock.restoreAll();
  }
  t.mock.method(globalThis, "fetch", async () => status("l1_anchored", { l1_settlement_txid: L1 }));
  assert.deepEqual(await checkFinality(H), { stage: "l1_anchored", l1Txid: L1 });
});

test("a verdict tx moves committed -> epoch_closed -> l1_anchored, then is never re-checked", async () => {
  const answers = [{ stage: "committed" }, { stage: "epoch_closed" }, { stage: "l1_anchored", l1Txid: L1 }];
  let calls = 0;
  const check = async () => answers[calls++]!;
  let a = await courtFinality(ev, {}, { now: 0, check });
  assert.equal(a[H]!.stage, "committed");
  assert.equal(Object.keys(a).length, 1, "only settlement txs are tracked");
  // inside the back-off window: no new call
  a = await courtFinality(ev, a, { now: 10_000, check });
  assert.equal(calls, 1);
  a = await courtFinality(ev, a, { now: recheckAfterMs(1), check });
  assert.equal(a[H]!.stage, "epoch_closed");
  a = await courtFinality(ev, a, { now: recheckAfterMs(1) + recheckAfterMs(2), check });
  assert.deepEqual([a[H]!.stage, a[H]!.l1Txid], ["l1_anchored", L1]);
  a = await courtFinality(ev, a, { now: 10 ** 9, check });
  assert.equal(calls, 3, "anchored txs keep their L1 txid without another call");
});

test("not_found is retried with back-off; failed is final; lookup errors keep the last stage", async () => {
  let next = { stage: "not_found" } as { stage: string; l1Txid?: string };
  let calls = 0;
  const check = async () => (calls++, next);
  let a = await courtFinality(ev, {}, { now: 0, check });
  assert.equal(a[H]!.stage, "not_found");
  next = { stage: "unknown" };
  a = await courtFinality(ev, a, { now: 60_000, check });
  assert.equal(a[H]!.stage, "not_found");
  assert.equal(a[H]!.checks, 2);
  next = { stage: "failed" };
  a = await courtFinality(ev, a, { now: 10 ** 6, check });
  assert.equal(a[H]!.stage, "failed");
  a = await courtFinality(ev, a, { now: 10 ** 9, check });
  assert.equal(calls, 3);
});

test("at most maxChecks tachi_txStatus calls per poll", async () => {
  const many = Array.from({ length: 20 }, (_, i) => ({ event: "Refunded", txHash: i.toString(16).padStart(64, "0") }));
  let calls = 0;
  const a = await courtFinality(many, {}, { now: 0, maxChecks: 5, check: async () => (calls++, { stage: "committed" }) });
  assert.equal(calls, 5);
  assert.equal(Object.values(a).filter((x) => x.stage === "unchecked").length, 15);
  assert.equal(recheckAfterMs(10), 300_000);
});
