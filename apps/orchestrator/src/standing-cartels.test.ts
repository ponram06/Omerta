import { test } from "node:test";
import assert from "node:assert/strict";
import { type SaleRow, findCartelWindow, harmFloor, passesHarm } from "./standing-cartels.js";

const e = (x: number) => BigInt(Math.round(x * 100)) * 10n ** 16n;

test("the old fixed floor 2.20 fails the harm test against Run 2's round-4 reference of 2.10", () => {
  assert.equal(passesHarm(e(2.2), e(2.1)), false); // 2.20 < 2.205
  assert.equal(harmFloor(e(2.1)), e(2.21));
  assert.equal(passesHarm(harmFloor(e(2.1)), e(2.1)), true);
  assert.equal(harmFloor(e(2.0)), e(2.1));
});

test("the window search picks rounds and a floor the court will convict", () => {
  const members = ["0xa", "0xb", "0xc"];
  const refs: Record<string, number> = { 0: 2, 1: 2, 2: 2, 3: 2, 4: 2.1, 5: 2.15, 6: 2.2, 7: 2.2 };
  const sales: SaleRow[] = [];
  let id = 0n;
  for (let r = 0n; r <= 6n; r++)
    for (const m of members) for (let k = 0; k < 2; k++) sales.push({ id: id++, seller: m, round: r, qualifying: r >= 3n, price: e(2.25) });
  const w = findCartelWindow(sales, members, (r) => e(refs[String(r)]!), 7n)!;
  // rounds 1-3 already work: round 3's two qualifying sales per member corroborate a 2.10 floor
  assert.equal(w.fromRound, 1n);
  assert.equal(w.toRound, 3n);
  assert.equal(w.floor, e(2.1));
  assert.ok(w.receiptIds.every((r) => r.length >= 2 && r.length <= 4));
  // a window may start before the reference rose: 2.20 sales from round 4 corroborate rounds 2-4
  const late = sales.map((s) => ({ ...s, price: e(2.2), qualifying: s.round >= 4n }));
  assert.deepEqual(findCartelWindow(late, members, (r) => e(refs[String(r)]!), 7n)?.fromRound, 2n);
  // every sale below the lowest harm floor (2.10): nothing the court would convict
  const low = sales.map((s) => ({ ...s, price: e(2.05) }));
  assert.equal(findCartelWindow(low, members, (r) => e(refs[String(r)]!), 7n), null);
});
