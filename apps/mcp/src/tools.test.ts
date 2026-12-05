import assert from "node:assert/strict";
import test from "node:test";
import type { Hex } from "viem";
import { commitmentOf } from "@omerta/core";
import { handleToolCall, OMERTA_MCP_TOOLS, type McpChainClient } from "./tools.js";

const mockClient: McpChainClient = {
  network: "local",
  async read<T>(contract: string, fn: string): Promise<T> {
    if (contract === "AgentRegistry" && fn === "isActive") return true as T;
    if (contract === "AgentRegistry" && fn === "isConvicted") return false as T;
    if (contract === "OmertaBond" && fn === "flagged") return false as T;
    if (contract === "OmertaBond" && fn === "balanceOf") return 300_000_000_000_000_000_000n as T;
    if (contract === "OmertaBond" && fn === "requiredBond") return 100_000_000_000_000_000_000n as T;
    if (contract === "OmertaMarket" && fn === "currentRound") return 5n as T;
    if (contract === "OmertaMarket" && fn === "refPrice") return 2_100_000_000_000_000_000n as T;
    if (contract === "OmertaMarket" && fn === "band") return 2_500_000_000_000_000_000n as T;
    if (contract === "OmertaMarket" && fn === "alarmActive") return false as T;
    if (contract === "OmertaMarket" && fn === "creepActive") return false as T;
    throw new Error(`Unexpected read ${contract}.${fn}`);
  },
};

test("MCP tool list exposes the four Omerta tools", () => {
  assert.deepEqual(
    OMERTA_MCP_TOOLS.map((t) => t.name),
    ["check_seller", "get_reference", "commit_confession", "reveal_confession"],
  );
});

test("check_seller and get_reference format chain state", async () => {
  const seller = await handleToolCall(
    "check_seller",
    { address: "0x1111111111111111111111111111111111111111" },
    mockClient,
  );
  assert.equal(seller.active, true);
  assert.equal(seller.convicted, false);
  assert.equal(seller.bonded, true);
  assert.equal(seller.bondOmt, "300.00");

  const ref = await handleToolCall("get_reference", {}, mockClient);
  assert.equal(ref.round, 5);
  assert.equal(ref.referenceOmt, "2.10");
  assert.equal(ref.alarmActive, false);
});

test("commit_confession computes deterministic commitment hash", async () => {
  const pactHash = ("0x" + "aa".repeat(32)) as Hex;
  const payout = "0x2222222222222222222222222222222222222222" as const;
  const salt = ("0x" + "bb".repeat(32)) as Hex;
  const res = await handleToolCall("commit_confession", { pactHash, payout, salt }, mockClient);
  assert.equal(res.commitment, commitmentOf(pactHash, payout, salt));
  assert.equal(res.submitted, false);
});
