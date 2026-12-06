import { test } from "node:test";
import assert from "node:assert/strict";
import { zeroAddress } from "viem";
import { msgDigest } from "@omerta/core";
import { type StoredMsg, bodyHash, currentMessages } from "./index.js";

const market = "0x5FbDB2315678afecb367f032d93F642f64180aa3" as const;
const from = "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65" as const;

function stored(receivedAt: string, mkt: `0x${string}` = market): StoredMsg {
  const body = JSON.stringify({ type: "chat", text: "hi" });
  const msg = { from, to: zeroAddress, round: 3n, seq: 0n, bodyHash: bodyHash(body) };
  return { msg, body, sig: "0x", digest: msgDigest(31337, mkt, msg), receivedAt };
}

test("messages from an earlier deployment at the same address are not replayed", () => {
  const stale = stored("2026-12-05T21:12:23.416Z"); // demo run, same Anvil addresses
  const fresh = stored("2026-12-05T21:13:50.000Z");
  const other = stored("2026-12-05T21:13:51.000Z", "0x0000000000000000000000000000000000000001");
  const kept = currentMessages([stale, fresh, other], 31337, market, "2026-12-05T21:13:48.192Z");
  assert.deepEqual(kept, [fresh]);
  // without a deployment time only the digest binds (older deployment files)
  assert.equal(currentMessages([stale, fresh], 31337, market).length, 2);
});
