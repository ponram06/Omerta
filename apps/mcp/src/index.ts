import { createInterface } from "node:readline";
import type { Hex } from "viem";
import { loadDeployment, loadEnv, makeReader, makeSender, networkFromEnv, Omerta } from "@omerta/core";
import { handleToolCall, OMERTA_MCP_TOOLS, type McpChainClient } from "./tools.js";

loadEnv();

async function buildClient(): Promise<McpChainClient> {
  const network = process.argv.includes("--tachi") ? "tachi" : networkFromEnv();
  const dep = loadDeployment(network);
  const reader = makeReader(network);
  const om = new Omerta(reader, dep);

  let sender: Awaited<ReturnType<typeof makeSender>> | undefined;
  try {
    sender = await makeSender(network, reader, "relayer1");
  } catch {
    sender = undefined;
  }

  return {
    network,
    read: (contract, fn, args = []) => om.read(contract, fn, args),
    submitCommit: sender
      ? async (commitment) => {
          const res = await om.call(sender, "OmertaCourt", "commit", [commitment]);
          return { txHash: res.hash as Hex };
        }
      : undefined,
    submitReveal: sender
      ? async (pact, sigs, payout, salt, receipts) => {
          const res = await om.call(sender, "OmertaCourt", "reveal", [pact, sigs, payout, salt, receipts]);
          return { txHash: res.hash as Hex };
        }
      : undefined,
  };
}

const client = await buildClient();
const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });

function send(msg: unknown): void {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

rl.on("line", async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let req: { jsonrpc?: string; id?: unknown; method?: string; params?: Record<string, unknown> };
  try {
    req = JSON.parse(trimmed);
  } catch {
    return;
  }
  const id = req.id;
  try {
    if (req.method === "initialize") {
      send({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: { name: "omerta-mcp", version: "0.1.0" },
        },
      });
      return;
    }
    if (req.method === "notifications/initialized") return;
    if (req.method === "tools/list") {
      send({ jsonrpc: "2.0", id, result: { tools: OMERTA_MCP_TOOLS } });
      return;
    }
    if (req.method === "tools/call") {
      const params = req.params ?? {};
      const name = String(params.name ?? "");
      const args = (params.arguments ?? {}) as Record<string, unknown>;
      const data = await handleToolCall(name, args, client);
      send({
        jsonrpc: "2.0",
        id,
        result: { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] },
      });
      return;
    }
    if (id !== undefined) {
      send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${req.method}` } });
    }
  } catch (err) {
    if (id !== undefined) {
      send({
        jsonrpc: "2.0",
        id,
        error: { code: -32000, message: err instanceof Error ? err.message : String(err) },
      });
    }
  }
});
