// Live Signet trigger server for the dashboard's "Try it" panel.
// Executes real Tachi Signet transactions via RELAYER1 / RELAYER2 without exposing keys to the browser.
import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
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
  type Pact,
} from "@omerta/core";
import type { Address, Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

loadEnv();

interface StandingCartel {
  pact: { members: Address[]; service: Hex; floor: string; fromRound: string; toRound: string; salt: Hex };
  sigs: Hex[];
  receiptIds: string[][];
}

const PORT = Number(process.env.TRY_IT_PORT ?? 4401);
const dep = loadDeployment("tachi");
const reader = makeReader("tachi");
const om = new Omerta(reader, dep);
const relayer1 = await makeSender("tachi", reader, "relayer1");
const relayer2 = await makeSender("tachi", reader, "relayer2");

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

function loadStandingCartels(): StandingCartel[] {
  const p = join(dataDir("tachi"), "standing-cartels.json");
  if (!existsSync(p)) return [];
  try {
    return JSON.parse(readFileSync(p, "utf8")) as StandingCartel[];
  } catch {
    return [];
  }
}

const usedCartels = new Set<string>();
let busy = false;

async function handleBuy() {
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
  return {
    ok: res.status === "success",
    txHash: res.hash,
    note: `Bought signal from ${activeSeller.name} via ${buyer.name} treasury on Tachi Signet.`,
    error: res.error,
  };
}

async function handleConfess() {
  const cartels = loadStandingCartels();
  const courtAddr = om.addr("OmertaCourt");
  let chosen: { raw: StandingCartel; pact: Pact; hash: Hex } | undefined;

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
    if (!anyConvicted) {
      chosen = { raw: c, pact, hash: h };
      break;
    }
    usedCartels.add(h);
  }

  if (!chosen) throw new Error("No unconvicted standing demo cartels remaining.");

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
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true, network: "tachi", standingCartels: loadStandingCartels().length }));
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
    res.writeHead(500, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : String(err) }));
  } finally {
    busy = false;
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Omerta live Try It trigger listening on http://127.0.0.1:${PORT}/try-it`);
});
