// Live Signet trigger server for the dashboard's "Try it" panel.
// Executes real Tachi Signet transactions via RELAYER1 / RELAYER2 without exposing keys to the browser.
import { createServer } from "node:http";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  commitmentOf,
  dataDir,
  loadDeployment,
  loadEnv,
  makeReader,
  makeSender,
  Omerta,
  omt,
  pactHash,
  randomBytes32,
  roleKey,
  SERVICE,
  signPact,
  signQuote,
  sortMembers,
  type Pact,
} from "@omerta/core";
import { btcSignal, liveSignalWanted } from "@omerta/seller";
import type { Address, Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

loadEnv();

interface StandingCartel {
  pactHash?: Hex;
  pact: { members: Address[]; service: Hex; floor: string; fromRound: string; toRound: string; salt: Hex };
  sigs: Hex[];
  receiptIds: string[][];
}

const PORT = Number(process.env.TRY_IT_PORT ?? 4401);
const MIN_RELAYER_SATS = Number(process.env.TRY_IT_MIN_RELAYER_SATS ?? 1500);
const TACHI_RPC = process.env.TACHI_RPC_URL ?? "https://rpc-signet.tachibtc.com";

const dep = loadDeployment("tachi");
const reader = makeReader("tachi");
const om = new Omerta(reader, dep);
const relayer1 = await makeSender("tachi", reader, "RELAYER1");
const relayer2 = await makeSender("tachi", reader, "RELAYER2");

const buyers = dep.agents.buyers.map((b, i) => ({
  name: b.name,
  treasury: b.treasury,
  acct: privateKeyToAccount(roleKey("tachi", `BUYER${i + 1}`)),
}));
const sellers = dep.agents.sellers.map((s, i) => ({
  name: s.name,
  address: s.address,
  acct: privateKeyToAccount(roleKey("tachi", `SELLER${i + 1}`)),
}));

const standingPath = join(dataDir("tachi"), "standing-cartels.json");

function loadStandingCartels(): StandingCartel[] {
  if (!existsSync(standingPath)) return [];
  try {
    return JSON.parse(readFileSync(standingPath, "utf8")) as StandingCartel[];
  } catch {
    return [];
  }
}

async function relayerSats(addr: Address): Promise<number> {
  try {
    const r = await fetch(`${TACHI_RPC.replace(/\/$/, "")}/tachi_getBalance?address=${addr}`, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) return 0;
    const j = (await r.json()) as { result?: { spendable?: string | number }; spendable?: string | number };
    return Number(j.result?.spendable ?? j.spendable ?? 0);
  } catch {
    return 0;
  }
}

async function reseedStandingCartels(count = 5): Promise<StandingCartel[]> {
  const members = sortMembers(sellers.map((s) => s.address));
  const n = await om.read<bigint>("OmertaMarket", "saleCount");
  const bySeller = new Map<string, string[]>(members.map((m) => [m.toLowerCase(), []]));
  const floor = omt(2.2);

  for (let i = 0n; i < n; i++) {
    const s = await om.read<{ seller: string; price: bigint; round: bigint }>("OmertaMarket", "getSale", [i]);
    if (s.round >= 4n && s.round <= 6n && s.price >= floor) {
      const arr = bySeller.get(s.seller.toLowerCase());
      if (arr && arr.length < 4) arr.push(i.toString());
    }
  }
  const receiptIds = members.map((m) => bySeller.get(m.toLowerCase())!);
  if (receiptIds.some((r) => r.length < 2)) return [];

  const fresh: StandingCartel[] = [];
  for (let k = 0; k < count; k++) {
    const pact: Pact = { members, service: SERVICE, floor, fromRound: 4n, toRound: 6n, salt: randomBytes32() };
    const sigs: Hex[] = [];
    for (const m of members) {
      const acct = sellers.find((s) => s.address.toLowerCase() === m.toLowerCase())!.acct;
      sigs.push(await signPact(acct, dep.chainId, om.addr("OmertaCourt"), pact));
    }
    const h = pactHash(dep.chainId, om.addr("OmertaCourt"), pact);
    fresh.push({
      pactHash: h,
      pact: { ...pact, floor: pact.floor.toString(), fromRound: pact.fromRound.toString(), toRound: pact.toRound.toString() },
      sigs,
      receiptIds,
    });
  }
  return fresh;
}

const usedCartels = new Set<string>();
let busy = false;

async function ensureRelayersFunded(): Promise<void> {
  const [s1, s2] = await Promise.all([relayerSats(relayer1.address), relayerSats(relayer2.address)]);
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
  for (const s of sellers) {
    const convicted = await om.read<boolean>("AgentRegistry", "isConvicted", [s.address]);
    if (!convicted) {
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
  const signal = res.status === "success" ? await btcSignal({ live: liveSignalWanted("tachi-signet") }) : undefined;
  return {
    ok: res.status === "success",
    txHash: res.hash,
    signal,
    note: `Bought signal from ${activeSeller.name} via ${buyer.name} treasury on Tachi Signet.`,
    error: res.error,
  };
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
    const anyConvicted = await om.read<boolean>("OmertaCourt", "isConvictedIn", [h, pact.members[0]!]);
    if (anyConvicted) {
      usedCartels.add(h);
      continue;
    }
    remaining.push({ raw: c, pact, hash: h });
  }

  if (remaining.length < 2) {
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
  const revealRes = await om.call(relayer2, "OmertaCourt", "reveal", [chosen.pact, chosen.raw.sigs, payout, salt, receipts]);
  if (revealRes.status !== "success") throw new Error(`Reveal failed: ${revealRes.error}`);
  usedCartels.add(chosen.hash);

  return {
    ok: true,
    txHash: revealRes.hash,
    pactHash: chosen.hash,
    note: `Confessed standing cartel ${chosen.hash.slice(0, 10)}… on Tachi Signet; payout credited to fresh address ${payout.slice(0, 10)}….`,
  };
}

const server = createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/health") {
    const all = loadStandingCartels();
    const activeCount = all.filter((c) => !c.pactHash || !usedCartels.has(c.pactHash)).length;
    const [s1, s2] = await Promise.all([relayerSats(relayer1.address), relayerSats(relayer2.address)]);
    res.writeHead(200, { "content-type": "application/json" });
    res.end(
      JSON.stringify({
        ok: true,
        network: "tachi",
        standingCartels: activeCount,
        relayer1Sats: s1,
        relayer2Sats: s2,
        paused: s1 < MIN_RELAYER_SATS || s2 < MIN_RELAYER_SATS,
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
    res.end(JSON.stringify({ ok: false, error: "Another live Signet transaction is in flight; retry in a few seconds." }));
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
  console.log(`Omerta live Try It trigger listening on http://127.0.0.1:${PORT}/try-it`);
});
