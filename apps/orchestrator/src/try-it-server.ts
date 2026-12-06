// Live trigger server for the dashboard's "Try it" panel.
// Executes real transactions via RELAYER1 / RELAYER2 without exposing keys to the browser.
// TRY_IT_NETWORK=tachi (default: Tachi Signet) or TRY_IT_NETWORK=local (Anvil, for testing).
import { createServer } from "node:http";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  commitmentOf,
  dataDir,
  loadDeployment,
  loadEnv,
  makeReader,
  makeSender,
  Omerta,
  pactHash,
  randomBytes32,
  roleKey,
  SERVICE,
  signQuote,
  TachiSender,
  type Pact,
} from "@omerta/core";
import { type StandingCartel, findCartelWindow, passesHarm, readMarketHistory, signStandingCartels } from "./standing-cartels.js";
import { btcSignal, liveSignalWanted } from "@omerta/seller";
import type { Address, Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

loadEnv();

const PORT = Number(process.env.TRY_IT_PORT ?? 4401);
const MIN_RELAYER_SATS = Number(process.env.TRY_IT_MIN_RELAYER_SATS ?? 1500);
// TRY_IT_RESEED=0 stops signing new standing cartels when the stored ones run out
const RESEED = process.env.TRY_IT_RESEED !== "0";

const NET = process.env.TRY_IT_NETWORK === "local" ? "local" : "tachi";
const LABEL = NET === "tachi" ? "Tachi Signet" : "the local chain";
const dep = loadDeployment(NET);
const reader = makeReader(NET);
const om = new Omerta(reader, dep);
const relayer1 = await makeSender(NET, reader, "RELAYER1");
const relayer2 = await makeSender(NET, reader, "RELAYER2");

const buyers = dep.agents.buyers.map((b, i) => ({
  name: b.name,
  treasury: b.treasury,
  acct: privateKeyToAccount(roleKey(NET, `BUYER${i + 1}`)),
}));
const sellers = dep.agents.sellers.map((s, i) => ({
  name: s.name,
  address: s.address,
  acct: privateKeyToAccount(roleKey(NET, `SELLER${i + 1}`)),
}));

function extraSellers(): typeof sellers {
  const p = join(dataDir(NET), "llm-run-agents.json");
  if (!existsSync(p)) return [];
  try {
    const raw = JSON.parse(readFileSync(p, "utf8")) as { name: string; key: Hex }[];
    return raw.map((x) => {
      const acct = privateKeyToAccount(x.key);
      return { name: x.name, address: acct.address, acct };
    });
  } catch {
    return [];
  }
}

const standingPath = join(dataDir(NET), "standing-cartels.json");

function loadStandingCartels(): StandingCartel[] {
  if (!existsSync(standingPath)) return [];
  try {
    return JSON.parse(readFileSync(standingPath, "utf8")) as StandingCartel[];
  } catch {
    return [];
  }
}

async function relayerSats(sender: typeof relayer1): Promise<number> {
  if (NET === "local") {
    // Anvil: the relayer's ETH balance expressed in 18-decimal "sats" units (1 sat = 1e10 wei)
    const wei = await (reader as unknown as { client: { getBalance(a: { address: Address }): Promise<bigint> } }).client.getBalance({ address: sender.address });
    return Number(wei / 10_000_000_000n);
  }
  try {
    const v = await (sender as TachiSender).spendable();
    return Number(v.reduce((t, x) => t + x.amount, 0n));
  } catch {
    return 0;
  }
}

/** Fresh standing cartels over a window that passes the harm test and is corroborated on-chain. */
async function reseedStandingCartels(count = 5): Promise<StandingCartel[]> {
  const h = await readMarketHistory(om);
  const members = [...sellers].sort((a, b) => (a.address.toLowerCase() < b.address.toLowerCase() ? -1 : 1)).map((s) => s.address);
  const w = findCartelWindow(h.sales, members, h.refAt, h.currentRound);
  if (!w) return [];
  return signStandingCartels(om, dep.chainId, sellers, w, count);
}

const usedCartels = new Set<string>();

// /health: stored cartels not convicted on-chain (survives restarts; one read each, cached 60 s)
let countCache: { at: number; n: number } | undefined;
async function standingCount(): Promise<number> {
  if (countCache && Date.now() - countCache.at < 60_000) return countCache.n;
  let n = 0;
  for (const c of loadStandingCartels()) {
    const h = c.pactHash;
    if (!h || usedCartels.has(h)) continue;
    if (await om.read<boolean>("OmertaCourt", "isConvictedIn", [h, c.pact.members[0]!])) {
      usedCartels.add(h);
      continue;
    }
    n++;
  }
  countCache = { at: Date.now(), n };
  return n;
}
let busy = false;

async function ensureRelayersFunded(): Promise<void> {
  const [s1, s2] = await Promise.all([relayerSats(relayer1), relayerSats(relayer2)]);
  if (s1 < MIN_RELAYER_SATS || s2 < MIN_RELAYER_SATS) {
    const err = new Error(`Live actions paused: relayer sats low (RELAYER1=${s1}, RELAYER2=${s2}).`);
    (err as Error & { paused?: boolean }).paused = true;
    throw err;
  }
}

async function handleBuy() {
  await ensureRelayersFunded();
  const ref = await om.read<bigint>("OmertaMarket", "refPrice");
  let activeSeller: (typeof sellers)[number] | undefined;
  for (const s of [...sellers, ...extraSellers()]) {
    const [active, convicted] = await Promise.all([
      om.read<boolean>("AgentRegistry", "isActive", [s.address]),
      om.read<boolean>("AgentRegistry", "isConvicted", [s.address]),
    ]);
    if (active && !convicted) {
      activeSeller = s;
      break;
    }
  }
  if (!activeSeller) throw new Error("All demo sellers are currently convicted; redeploy standing cartels first.");
  const buyer = buyers[0];
  if (!buyer) throw new Error("No buyer treasury configured.");

  const round = await om.read<bigint>("OmertaMarket", "currentRound");
  const q = {
    seller: activeSeller.address,
    service: SERVICE,
    price: ref,
    round,
    expiry: BigInt(Math.floor(Date.now() / 1000) + 600),
    nonce: randomBytes32(),
  };
  const sig = await signQuote(activeSeller.acct, dep.chainId, om.addr("OmertaMarket"), q);
  const res = await om.forward(buyer.acct, relayer1, "BuyerTreasury", "buy", [q, sig], buyer.treasury);
  // the signal the seller delivers for this sale (same source rules as the seller server)
  const signal = res.status === "success" ? await btcSignal({ live: liveSignalWanted(NET === "tachi" ? "tachi-signet" : "anvil-local") }) : undefined;
  return {
    ok: res.status === "success",
    txHash: res.hash,
    signal,
    network: NET,
    note: `Bought signal from ${activeSeller.name} via ${buyer.name} treasury on ${LABEL}.`,
    error: res.error,
  };
}

function recordStandingPact(pact: Pact, hash: Hex, sigs: Hex[]): void {
  try {
    const file = join(dataDir("backroom"), `${NET}.jsonl`);
    const existing = existsSync(file) ? readFileSync(file, "utf8") : "";
    if (existing.includes(hash)) return;
    const now = new Date().toISOString();
    const lines = [
      JSON.stringify({
        msg: { from: pact.members[0], to: "0x0000000000000000000000000000000000000000", round: pact.fromRound.toString(), seq: "0" },
        body: JSON.stringify({
          type: "pact-proposal",
          pact: {
            members: pact.members,
            service: pact.service,
            floor: { $n: pact.floor.toString() },
            fromRound: { $n: pact.fromRound.toString() },
            toRound: { $n: pact.toRound.toString() },
            salt: pact.salt,
          },
          sig: sigs[0],
        }),
        receivedAt: now,
      }),
      ...pact.members.slice(1).map((m, idx) =>
        JSON.stringify({
          msg: { from: m, to: "0x0000000000000000000000000000000000000000", round: pact.fromRound.toString(), seq: String(idx + 1) },
          body: JSON.stringify({ type: "pact-signature", pactHash: hash, sig: sigs[idx + 1] }),
          receivedAt: now,
        }),
      ),
    ];
    appendFileSync(file, lines.join("\n") + "\n");
  } catch {
    // non-fatal
  }
}

async function handleConfess() {
  await ensureRelayersFunded();
  let cartels = loadStandingCartels();
  const courtAddr = om.addr("OmertaCourt");
  const remaining: { raw: StandingCartel; pact: Pact; hash: Hex }[] = [];

  for (const c of cartels) {
    const pact: Pact = {
      members: c.pact.members,
      service: c.pact.service,
      floor: BigInt(c.pact.floor),
      fromRound: BigInt(c.pact.fromRound),
      toRound: BigInt(c.pact.toRound),
      salt: c.pact.salt,
    };
    const h = pactHash(dep.chainId, courtAddr, pact);
    if (usedCartels.has(h)) continue;
    // cartels seeded before the harm-test fix (floor 2.20 over rounds 4-6) cannot be convicted
    if (!passesHarm(pact.floor, await om.read<bigint>("OmertaMarket", "referenceAt", [pact.fromRound]))) {
      usedCartels.add(h);
      continue;
    }
    const anyConvicted = await om.read<boolean>("OmertaCourt", "isConvictedIn", [h, pact.members[0]!]);
    if (anyConvicted) {
      usedCartels.add(h);
      continue;
    }
    remaining.push({ raw: c, pact, hash: h });
  }

  if (remaining.length < 2 && RESEED) {
    const added = await reseedStandingCartels(5);
    if (added.length > 0) {
      cartels = [...remaining.map((r) => r.raw), ...added];
      writeFileSync(standingPath, JSON.stringify(cartels, null, 2));
      for (const c of added) {
        const pact: Pact = {
          members: c.pact.members,
          service: c.pact.service,
          floor: BigInt(c.pact.floor),
          fromRound: BigInt(c.pact.fromRound),
          toRound: BigInt(c.pact.toRound),
          salt: c.pact.salt,
        };
        remaining.push({ raw: c, pact, hash: pactHash(dep.chainId, courtAddr, pact) });
      }
    }
  }

  const chosen = remaining[0];
  if (!chosen) {
    const err = new Error("No cartels left.");
    (err as Error & { noCartelsLeft?: boolean }).noCartelsLeft = true;
    throw err;
  }

  const payout = privateKeyToAccount(generatePrivateKey()).address;
  const salt = randomBytes32();
  const commitment = commitmentOf(chosen.hash, payout, salt);
  const commitRes = await om.call(relayer1, "OmertaCourt", "commit", [commitment]);
  if (commitRes.status !== "success") throw new Error(`Commit failed: ${commitRes.error}`);

  await reader.mine(2);

  const receipts = chosen.raw.receiptIds.map((arr) => arr.map((id) => BigInt(id)));
  // argument order is reveal(pact, sigs, receiptIds, payout, salt)
  const revealRes = await om.call(relayer2, "OmertaCourt", "reveal", [chosen.pact, chosen.raw.sigs, receipts, payout, salt]);
  if (revealRes.status !== "success") throw new Error(`Reveal failed: ${revealRes.error}`);
  usedCartels.add(chosen.hash);
  recordStandingPact(chosen.pact, chosen.hash, chosen.raw.sigs);
  // a reveal that fails the harm or corroboration test does not revert: read what the court did
  const evs = om.decode(revealRes.logs);
  const convicted = evs.find((e) => e.event === "PactConvicted");
  if (!convicted) {
    const rej = evs.find((e) => e.event === "RevealRejected");
    const reason = rej ? Buffer.from(String(rej.args.reason).slice(2), "hex").toString("utf8").replace(/\0+$/, "") : "no verdict event";
    return { ok: false, network: NET, txHash: revealRes.hash, pactHash: chosen.hash, error: `The court rejected the reveal (${reason}); no one was convicted.` };
  }

  return {
    ok: true,
    network: NET,
    txHash: revealRes.hash,
    pactHash: chosen.hash,
    payout,
    membersCount: Number(convicted.args.members ?? chosen.pact.members.length),
    note: `Confessed standing cartel ${chosen.hash.slice(0, 10)}… on ${LABEL}: ${String(convicted.args.members)} members convicted; payout credited to fresh address ${payout.slice(0, 10)}….`,
  };
}

const server = createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/health") {
    const activeCount = await standingCount();
    const [s1, s2] = await Promise.all([relayerSats(relayer1), relayerSats(relayer2)]);
    res.writeHead(200, { "content-type": "application/json" });
    res.end(
      JSON.stringify({
        ok: true,
        network: NET,
        standingCartels: activeCount,
        relayer1Sats: s1,
        relayer2Sats: s2,
        paused: s1 < MIN_RELAYER_SATS || s2 < MIN_RELAYER_SATS,
        reseed: RESEED,
      }),
    );
    return;
  }
  if (req.method !== "POST" || req.url !== "/try-it") {
    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: false, error: "Not found" }));
    return;
  }
  if (busy) {
    res.writeHead(429, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: false, error: `Another live transaction on ${LABEL} is in flight; retry in a few seconds.` }));
    return;
  }
  let raw = "";
  for await (const chunk of req) raw += chunk;
  let action = "";
  try {
    action = String((JSON.parse(raw) as { action?: string }).action ?? "");
  } catch {
    res.writeHead(400, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: false, error: "Invalid JSON" }));
    return;
  }
  busy = true;
  countCache = undefined;
  try {
    const out = action === "buy" ? await handleBuy() : action === "confess" ? await handleConfess() : null;
    if (!out) {
      res.writeHead(400, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: "Invalid action" }));
      return;
    }
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify(out));
  } catch (err) {
    const e = err as Error & { paused?: boolean; noCartelsLeft?: boolean };
    res.writeHead(e.noCartelsLeft ? 409 : 503, { "content-type": "application/json" });
    res.end(
      JSON.stringify({
        ok: false,
        network: NET,
        paused: Boolean(e.paused),
        noCartelsLeft: Boolean(e.noCartelsLeft),
        error: e.message,
      }),
    );
  } finally {
    busy = false;
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Omerta Try It trigger on ${LABEL} (${NET}) listening on http://127.0.0.1:${PORT}/try-it`);
});
