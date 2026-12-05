import { test } from "node:test";
import assert from "node:assert/strict";
import { checkFinality } from "./finality.js";

test("finality requires matching transaction and a settlement ID", async t => {
  const hash = "a".repeat(64);
  const anchor = "b".repeat(64);
  const record = { tx_hash: hash, finality: "l1_anchored", code: 0, l1_settlement_txid: anchor };
  t.mock.method(globalThis, "fetch", async () => Response.json(record));
  assert.equal((await checkFinality(hash)).l1Txid, anchor);
  record.tx_hash = anchor;
  assert.equal((await checkFinality(hash)).stage, "unknown");
  record.tx_hash = hash;
  record.l1_settlement_txid = "";
  assert.equal((await checkFinality(hash)).stage, "unknown");
});
