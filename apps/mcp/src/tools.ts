import type { Address, Hex } from "viem";
import { commitmentOf, fmtOmt, SERVICE, type Pact } from "@omerta/core";

export interface McpChainClient {
  network: "local" | "tachi";
  read: <T>(contract: "AgentRegistry" | "OmertaBond" | "OmertaMarket" | "OmertaCourt", fn: string, args?: readonly unknown[]) => Promise<T>;
  submitCommit?: (commitment: Hex) => Promise<{ txHash: Hex; l1Txid?: string }>;
  submitReveal?: (pact: Pact, sigs: Hex[], payout: Address, salt: Hex, receipts: bigint[]) => Promise<{ txHash: Hex; l1Txid?: string }>;
}

export const OMERTA_MCP_TOOLS = [
  {
    name: "check_seller",
    description: "Check whether a seller address is bonded, flagged, active, or convicted on Omerta.",
    inputSchema: {
      type: "object",
      properties: {
        address: { type: "string", description: "Seller EVM address (0x...)" },
      },
      required: ["address"],
    },
  },
  {
    name: "get_reference",
    description: "Get the current fair reference price, round, alarm status, and price band from OmertaMarket.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "commit_confession",
    description: "Compute a confession commitment hash and submit it to OmertaCourt (if a relayer/signer is configured).",
    inputSchema: {
      type: "object",
      properties: {
        pactHash: { type: "string", description: "0x-prefixed bytes32 pact hash" },
        payout: { type: "string", description: "Payout recipient address (0x...)" },
        salt: { type: "string", description: "0x-prefixed bytes32 secret salt" },
      },
      required: ["pactHash", "payout", "salt"],
    },
  },
  {
    name: "reveal_confession",
    description: "Reveal a previously committed confession with the signed pact and corroborating sale receipt IDs.",
    inputSchema: {
      type: "object",
      properties: {
        pact: {
          type: "object",
          properties: {
            members: { type: "array", items: { type: "string" } },
            service: { type: "string" },
            floor: { type: "string" },
            fromRound: { type: "string" },
            toRound: { type: "string" },
            salt: { type: "string" },
          },
          required: ["members", "floor", "fromRound", "toRound", "salt"],
        },
        sigs: { type: "array", items: { type: "string" } },
        payout: { type: "string" },
        salt: { type: "string" },
        receipts: { type: "array", items: { type: "string" } },
      },
      required: ["pact", "sigs", "payout", "salt", "receipts"],
    },
  },
] as const;

export async function handleToolCall(
  name: string,
  args: Record<string, unknown>,
  client: McpChainClient,
): Promise<Record<string, unknown>> {
  switch (name) {
    case "check_seller": {
      const address = String(args.address ?? "") as Address;
      if (!/^0x[0-9a-fA-F]{40}$/.test(address)) {
        throw new Error(`Invalid seller address: ${address}`);
      }
      const [active, convicted, flagged, bondWei, requiredWei] = await Promise.all([
        client.read<boolean>("AgentRegistry", "isActive", [address]),
        client.read<boolean>("AgentRegistry", "isConvicted", [address]),
        client.read<boolean>("OmertaBond", "flagged", [address]),
        client.read<bigint>("OmertaBond", "balanceOf", [address]),
        client.read<bigint>("OmertaBond", "requiredBond", [address]),
      ]);
      return {
        network: client.network,
        address,
        active,
        convicted,
        flagged,
        bonded: bondWei > 0n,
        bondOmt: fmtOmt(bondWei),
        requiredBondOmt: fmtOmt(requiredWei),
      };
    }

    case "get_reference": {
      const [round, refWei, bandWei, alarm, creep] = await Promise.all([
        client.read<bigint>("OmertaMarket", "currentRound"),
        client.read<bigint>("OmertaMarket", "refPrice"),
        client.read<bigint>("OmertaMarket", "band"),
        client.read<boolean>("OmertaMarket", "alarmActive"),
        client.read<boolean>("OmertaMarket", "creepActive"),
      ]);
      return {
        network: client.network,
        round: Number(round),
        referenceOmt: fmtOmt(refWei),
        referenceWei: refWei.toString(),
        bandOmt: fmtOmt(bandWei),
        alarmActive: alarm,
        creepActive: creep,
      };
    }

    case "commit_confession": {
      const pactHash = String(args.pactHash ?? "") as Hex;
      const payout = String(args.payout ?? "") as Address;
      const salt = String(args.salt ?? "") as Hex;
      const commitment = commitmentOf(pactHash, payout, salt);
      if (!client.submitCommit) {
        return {
          network: client.network,
          commitment,
          submitted: false,
          note: "Read-only mode: configure RELAYER_KEY or RELAYER_URL to submit commit(commitment) on-chain.",
        };
      }
      const res = await client.submitCommit(commitment);
      return { network: client.network, commitment, submitted: true, ...res };
    }

    case "reveal_confession": {
      const rawPact = args.pact as {
        members: string[];
        service?: string;
        floor: string | number | bigint;
        fromRound: string | number | bigint;
        toRound: string | number | bigint;
        salt: string;
      };
      const pact: Pact = {
        members: rawPact.members as Address[],
        service: (rawPact.service ?? SERVICE) as Hex,
        floor: BigInt(rawPact.floor),
        fromRound: BigInt(rawPact.fromRound),
        toRound: BigInt(rawPact.toRound),
        salt: rawPact.salt as Hex,
      };
      const sigs = (args.sigs as string[]) as Hex[];
      const payout = String(args.payout ?? "") as Address;
      const salt = String(args.salt ?? "") as Hex;
      const receipts = (args.receipts as (string | number | bigint)[]).map((r) => BigInt(r));
      if (!client.submitReveal) {
        return {
          network: client.network,
          submitted: false,
          note: "Read-only mode: configure RELAYER_KEY or RELAYER_URL to submit reveal(...) on-chain.",
        };
      }
      const res = await client.submitReveal(pact, sigs, payout, salt, receipts);
      return { network: client.network, submitted: true, ...res };
    }

    default:
      throw new Error(`Unknown MCP tool: ${name}`);
  }
}
