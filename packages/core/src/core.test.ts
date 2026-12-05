import { test } from "node:test";
import assert from "node:assert/strict";
import { evmAddressFromPubKey } from "@tachibtc/tachi-sdk-ts";
import { privateKeyToAccount } from "viem/accounts";
import {
  band,
  commitmentOf,
  confessionAdvantage,
  deterrenceThreshold,
  evmAddress,
  fmtOmt,
  generateEvenYKey,
  isEvenY,
  median,
  medianOfMedians,
  merkleRoot,
  omt,
  passesHarmTest,
  rhoBps,
  sortMembers,
  taprootAddress,
  xOnlyPubKey,
  pactHash,
  signPact,
  SERVICE,
} from "./index.js";
import { recoverTypedDataAddress } from "viem";
import { courtDomain, pactTypes } from "./eip712.js";

test("median and median of per-buyer medians", () => {
  assert.equal(median([]), 0n);
  assert.equal(median([3n, 1n, 2n]), 2n);
  assert.equal(median([4n, 1n, 2n, 3n]), 2n); // (2+3)/2 = 2 (integer)
  assert.equal(medianOfMedians([[omt(2.0), omt(2.1), omt(2.2)], [omt(2), omt(2), omt(2)]]), omt(2.05));
});

test("band, harm test, rho schedule", () => {
  assert.equal(band(omt(2)), omt(2.5));
  assert.ok(passesHarmTest(omt(2.1), omt(2)));
  assert.ok(!passesHarmTest(omt(2.09), omt(2)));
  assert.equal(rhoBps(null), 7500n);
  assert.equal(rhoBps(1), 7000n);
  assert.equal(rhoBps(10), 5500n);
  for (const n of [2, 3, 4, 5]) assert.ok(rhoBps(10) * BigInt(n) > 10_000n, "rho > 1/n");
});

test("deterrence threshold matches docs table (B = 1)", () => {
  assert.equal(deterrenceThreshold(2, omt(1)), omt(0.5));
  assert.equal(deterrenceThreshold(3, omt(1)), omt(1.25));
  assert.equal(deterrenceThreshold(5, omt(1)), omt(2.75));
});

test("unequal bonds: small member confesses, big may not (docs 7.1 worked example)", () => {
  const sum = omt(1000);
  const big = confessionAdvantage({ rhoBps: 7500n, sumBonds: sum, ownBond: omt(600), ownDeposit: 0n, remainingCartelProfit: omt(240) });
  const small = confessionAdvantage({ rhoBps: 7500n, sumBonds: sum, ownBond: omt(100), ownDeposit: 0n, remainingCartelProfit: omt(40) });
  assert.ok(big < 0n);
  assert.ok(small > 0n);
});

test("even-y keys: viem address == Tachi msg.sender", () => {
  for (let i = 0; i < 5; i++) {
    const pk = generateEvenYKey();
    assert.ok(isEvenY(pk));
    const x = xOnlyPubKey(pk);
    assert.equal(evmAddressFromPubKey(x.slice(2)).toLowerCase(), evmAddress(pk).toLowerCase());
    assert.match(taprootAddress(x), /^tb1p[0-9a-z]{58}$/);
  }
});

test("pact signatures recover to members; hash is order-sensitive", async () => {
  const a = privateKeyToAccount(generateEvenYKey());
  const b = privateKeyToAccount(generateEvenYKey());
  const court = "0x00000000000000000000000000000000000000c0" as const;
  const p = { members: sortMembers([a.address, b.address]), service: SERVICE, floor: omt(2.4), fromRound: 4n, toRound: 8n, salt: SERVICE };
  const sig = await signPact(a, 31337, court, p);
  const rec = await recoverTypedDataAddress({ domain: courtDomain(31337, court), types: pactTypes, primaryType: "Pact", message: p, signature: sig });
  assert.equal(rec, a.address);
  const swapped = { ...p, members: [...p.members].reverse() };
  assert.notEqual(pactHash(31337, court, p), pactHash(31337, court, swapped));
});

test("commitment and merkle root are deterministic", () => {
  const h = "0x" + "11".repeat(32);
  const c1 = commitmentOf(h as `0x${string}`, "0x000000000000000000000000000000000000fee1", ("0x" + "22".repeat(32)) as `0x${string}`);
  const c2 = commitmentOf(h as `0x${string}`, "0x000000000000000000000000000000000000fee1", ("0x" + "22".repeat(32)) as `0x${string}`);
  assert.equal(c1, c2);
  const l = [c1, h as `0x${string}`];
  assert.equal(merkleRoot(l), merkleRoot([...l].reverse()), "sorted pairs");
});

test("fmtOmt", () => {
  assert.equal(fmtOmt(omt(2.4)), "2.40");
  assert.equal(fmtOmt(-omt(1.5)), "-1.50");
});
