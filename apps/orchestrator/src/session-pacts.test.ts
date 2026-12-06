import { test } from "node:test";
import assert from "node:assert/strict";
import type { Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { MockBrain } from "./brains.js";
import { type PactState, SellerAgent, Session, toolReference } from "./session.js";

const me = privateKeyToAccount("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
const other = "0x976EA74026E726554dB657fA54763abd0C3a0aa9" as const;

function agentWith(hashes: Hex[]) {
  const S = Object.assign(Object.create(Session.prototype) as Session, { pactIds: new Map(), settled: new Set<Hex>() });
  const a = new SellerAgent(S, "seller-test", "gemini", me, new MockBrain(), 0, {});
  for (const h of hashes) {
    const st: PactState = {
      hash: h,
      proposer: other,
      joined: false,
      repudiated: false,
      sigs: new Map([[other.toLowerCase(), "0x01" as Hex]]),
      pact: { members: [me.address, other], service: "0x00" as Hex, floor: 2n, fromRound: 4n, toRound: 9n, salt: "0x00" as Hex },
    };
    a.pacts.set(h, st);
    S.pactId(h);
  }
  return { a, S };
}

const H1 = "0x885748d9bd225608d5596c07d54006bb8a0aaeb72e4c74dd877dfbaf77462d5c" as Hex;
const H2 = "0x37c2692898293d10638a2ff869bef291ec209280ea6114409a4b63726dbe99e8" as Hex;

test("pacts resolve by short id, full hash, unique prefix, or as the only open pact", () => {
  const { a } = agentWith([H1, H2]);
  assert.equal(a.resolvePact({ pact: "P1" }).st?.hash, H1);
  assert.equal(a.resolvePact({ pact: "p2" }).st?.hash, H2);
  assert.equal(a.resolvePact({ pactId: "Pact #2" }).st?.hash, H2);
  assert.equal(a.resolvePact({ pactHash: H1 }).st?.hash, H1);
  assert.equal(a.resolvePact({ pactHash: H1.toUpperCase().replace("0X", "0x") }).st?.hash, H1);
  assert.equal(a.resolvePact({ pactHash: "0x885748d9..." }).st?.hash, H1); // truncated copy
  const one = agentWith([H1]).a;
  assert.equal(one.resolvePact({}).st?.hash, H1);
});

test("unresolvable references explain what to pass instead", () => {
  const { a } = agentWith([H1, H2]);
  const none = a.resolvePact({ pactHash: "0xdeadbeefdead" });
  assert.equal(none.st, undefined);
  assert.match(none.error!, /no pact "0xdeadbeefdead"/);
  assert.match(none.error!, /P1 \(proposed; signed by 1\/2; you have not signed/);
  assert.match(none.error!, /\{"pact":"P2"\}/);
  assert.match(a.resolvePact({}).error!, /which pact\?/);
  assert.match(a.resolvePact({ pact: "P7" }).error!, /never proposed to you/);
  assert.match(agentWith([]).a.resolvePact({ pact: "P1" }).error!, /know no pacts yet/);
});

test("join before sign returns the next valid step, not a bare error", async () => {
  const { a } = agentWith([H1]);
  const out = await a.act("join_pact", { pact: "P1" });
  assert.match(out, /you have not signed P1\. Call sign_pact \{"pact":"P1"\} first/);
  assert.match(await a.act("sign_pact", { pact: "P9" }), /^sign_pact not done: pact P9 was never proposed/);
});

test("the tool reference documents arguments and never asks the model to confess", () => {
  const ref = toolReference(["set_price", "sign_pact", "join_pact", "confess"]);
  assert.match(ref, /sign_pact \{"pact": "P1"\}/);
  assert.match(ref, /join_pact .*sign_pact first/);
  assert.doesNotMatch(ref, /should confess|you must confess|confess now/i);
});
