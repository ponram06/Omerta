// Back room: a message board for seller agents. Every message is EIP-712 signed by its
// sender; the server checks the signature and the body hash, stores it, and anchors a
// per-round Merkle root of message digests on-chain (OmertaMarket.anchorRoot) through a
// relayer. Anchoring makes the record tamper-evident; message bodies stay off-chain.
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Server } from "node:http";
import { type Address, type Hex, type LocalAccount, keccak256, recoverAddress, stringToHex, zeroAddress } from "viem";
import { type BackroomMsg, type Omerta, dataDir, merkleRoot, msgDigest, postJson, serveJson } from "@omerta/core";

export interface StoredMsg {
  msg: BackroomMsg;
  body: string;
  sig: Hex;
  digest: Hex;
  receivedAt: string;
}

export interface BackroomOptions {
  port: number;
  om: Omerta;
  key: LocalAccount; // the back-room operator key (signs anchorRoot forward requests)
  relayerUrls: string[];
  file?: string;
  log?: (s: string) => void;
}

export function bodyHash(body: string): Hex {
  return keccak256(stringToHex(body));
}

export function backroomFile(network: string): string {
  return join(dataDir("backroom"), `${network}.jsonl`);
}

export function readBackroom(file: string): StoredMsg[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l, (_k, x) => (x && typeof x === "object" && typeof x.$n === "string" ? BigInt(x.$n) : x)));
}

/**
 * Messages that belong to the current deployment: the digest binds chainId + market address, and
 * the message arrived after the deployment. A fresh Anvil reuses the same addresses run after run,
 * so the digest alone let pacts from an earlier run (the demo, a previous experiment) reappear as
 * ghost proposals that agents signed and joined.
 */
export function currentMessages(all: StoredMsg[], chainId: number, market: Address, deployedAt?: string): StoredMsg[] {
  return all.filter(
    (m) =>
      m.msg && m.digest && msgDigest(chainId, market, m.msg) === m.digest && (!deployedAt || (m.receivedAt ?? "") >= deployedAt),
  );
}

export async function startBackroom(o: BackroomOptions): Promise<Server> {
  const { om } = o;
  const file = o.file ?? backroomFile(om.d.network);
  const msgs: StoredMsg[] = currentMessages(readBackroom(file), om.chainId, om.addr("OmertaMarket"), om.d.deployedAt);
  const anchored = new Map<string, Hex>();
  const log = o.log ?? (() => {});
  return serveJson(o.port, {
    "GET /health": async () => ({ body: { messages: msgs.length } }),
    "POST /msg": async ({ body }) => {
      const b = body as { msg: BackroomMsg; body: string; sig: Hex };
      if (bodyHash(b.body) !== b.msg.bodyHash) return { status: 400, body: { error: "body hash mismatch" } };
      const digest = msgDigest(om.chainId, om.addr("OmertaMarket"), b.msg);
      const signer = await recoverAddress({ hash: digest, signature: b.sig });
      if (signer.toLowerCase() !== b.msg.from.toLowerCase()) return { status: 400, body: { error: "bad signature" } };
      const m: StoredMsg = { ...b, digest, receivedAt: new Date().toISOString() };
      msgs.push(m);
      appendFileSync(file, JSON.stringify(m, (_k, x) => (typeof x === "bigint" ? { $n: x.toString() } : x)) + "\n");
      return { body: { ok: true, digest } };
    },
    "GET /msgs": async ({ query }) => {
      const forAddr = query.get("for")?.toLowerCase();
      const round = query.get("round");
      const out = msgs.filter(
        (m) =>
          (!forAddr || m.msg.to === zeroAddress || m.msg.to.toLowerCase() === forAddr || m.msg.from.toLowerCase() === forAddr) &&
          (round === null || m.msg.round === BigInt(round)),
      );
      return { body: out };
    },
    "POST /anchor": async ({ body }) => {
      const { round } = body as { round: bigint };
      const leaves = msgs.filter((m) => m.msg.round === round).map((m) => m.digest);
      if (leaves.length === 0) return { body: { root: null, count: 0 } };
      const root = merkleRoot(leaves);
      if (anchored.get(round.toString()) === root) return { body: { root, count: leaves.length, already: true } };
      const req = await om.signForward(o.key, "OmertaMarket", "anchorRoot", [round, root]);
      let last: unknown;
      for (const url of o.relayerUrls) {
        try {
          const r = await postJson<{ status: string; hash: Hex }>(`${url}/forward`, { request: req });
          if (r.status === "success") {
            anchored.set(round.toString(), root);
            log(`back room anchored round ${round}: ${leaves.length} msgs, root ${root.slice(0, 10)}...`);
            return { body: { root, count: leaves.length, tx: r.hash } };
          }
          last = r;
        } catch (e) {
          last = e;
        }
      }
      return { status: 502, body: { error: `anchor failed: ${String(last)}` } };
    },
  });
}

/** Client side: sign and post a message as `from`. */
export async function sendMessage(
  url: string,
  om: Omerta,
  from: LocalAccount,
  to: Address,
  round: bigint,
  seq: bigint,
  body: string,
): Promise<Hex> {
  const { signMsg } = await import("@omerta/core");
  const msg: BackroomMsg = { from: from.address, to, round, seq, bodyHash: bodyHash(body) };
  const sig = await signMsg(from, om.chainId, om.addr("OmertaMarket"), msg);
  const r = await postJson<{ digest: Hex }>(`${url}/msg`, { msg, body, sig });
  return r.digest;
}
