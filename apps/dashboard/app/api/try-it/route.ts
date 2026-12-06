import { NextResponse } from "next/server";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_BUY_PER_VISITOR = 3;
const MAX_CONFESS_PER_VISITOR = 1;
const BUY_DAILY_CAP = Number(process.env.TRY_IT_DAILY_CAP ?? 25);
const CONFESS_DAILY_CAP = Number(process.env.TRY_IT_CONFESS_DAILY_CAP ?? 8);
const TACHI_RPC = process.env.TACHI_RPC_URL ?? "https://rpc-signet.tachibtc.com";

const buyHits = new Map<string, number[]>();
const confessHits = new Map<string, number[]>();
let dailyState = { day: new Date().toISOString().slice(0, 10), buy: 0, confess: 0 };

function checkLimits(
  ip: string,
  action: "buy" | "confess",
): { ok: true; visitorRemaining: number; dailyRemaining: number } | { ok: false; error: string; retryAfterSeconds: number } {
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  if (dailyState.day !== today) dailyState = { day: today, buy: 0, confess: 0 };

  const cap = action === "confess" ? CONFESS_DAILY_CAP : BUY_DAILY_CAP;
  const used = action === "confess" ? dailyState.confess : dailyState.buy;
  if (used >= cap) {
    return {
      ok: false,
      error: `Live ${action} unavailable: daily Signet cap (${cap}/day) reached. Resets at 00:00 UTC.`,
      retryAfterSeconds: 3600,
    };
  }

  const store = action === "confess" ? confessHits : buyHits;
  const maxPerVisitor = action === "confess" ? MAX_CONFESS_PER_VISITOR : MAX_BUY_PER_VISITOR;
  const recent = (store.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= maxPerVisitor) {
    const oldest = recent[0]!;
    const retryAfterSeconds = Math.max(1, Math.ceil((WINDOW_MS - (now - oldest)) / 1000));
    store.set(ip, recent);
    return {
      ok: false,
      error: `Rate limit reached (${maxPerVisitor} ${action} per 10 minutes per visitor). Try again in ${retryAfterSeconds}s.`,
      retryAfterSeconds,
    };
  }

  recent.push(now);
  store.set(ip, recent);
  if (action === "confess") dailyState.confess += 1;
  else dailyState.buy += 1;

  return {
    ok: true,
    visitorRemaining: maxPerVisitor - recent.length,
    dailyRemaining: cap - (action === "confess" ? dailyState.confess : dailyState.buy),
  };
}

// tachi_txStatus answers are cached per tx for 10 s so pages polling the same tx stay well inside
// Tachi's ~60 reads/min.
const statusCache = new Map<string, { at: number; body: Record<string, unknown> }>();

/**
 * What the panel needs before the first click: which network the trigger runs on, whether it is
 * paused for relayer sats, and whether any standing cartel is left. Balances are not passed on.
 */
async function health() {
  const base = process.env.OMERTA_TRY_IT_URL;
  if (!base) return NextResponse.json({ ok: false, unavailable: true });
  try {
    const healthUrl = `${base.replace(/\/try-it\/?$/, "").replace(/\/$/, "")}/health`;
    const r = await fetch(healthUrl, { cache: "no-store", signal: AbortSignal.timeout(4000) });
    const h = (await r.json()) as { network?: string; paused?: boolean; standingCartels?: number; reseed?: boolean };
    return NextResponse.json({
      ok: r.ok,
      network: h.network === "local" ? "local" : "tachi",
      paused: Boolean(h.paused),
      noCartelsLeft: h.standingCartels === 0 && h.reseed === false,
    });
  } catch {
    return NextResponse.json({ ok: false, unavailable: true });
  }
}

/** Settlement status of one Tachi tx, from tachi_txStatus?hash=<64 hex> (the only accepted form). */
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (url.searchParams.has("health")) return health();
  const tx = url.searchParams.get("tx")?.trim();
  if (!tx || !/^(0x)?[0-9a-fA-F]{64}$/.test(tx)) {
    return NextResponse.json({ ok: false, error: "Invalid tx hash" }, { status: 400 });
  }
  const clean = tx.replace(/^0x/, "").toLowerCase();
  const hit = statusCache.get(clean);
  if (hit && Date.now() - hit.at < 10_000) return NextResponse.json(hit.body);
  try {
    const r = await fetch(`${TACHI_RPC.replace(/\/$/, "")}/tachi_txStatus?hash=${clean}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) return NextResponse.json({ ok: true, status: "pending", stage: "unknown" });
    const s = (await r.json()) as { tx_hash?: string; finality?: string; code?: number; l1_settlement_txid?: string; block_height?: number };
    if (s.tx_hash?.toLowerCase() !== clean) return NextResponse.json({ ok: true, status: "pending", stage: "unknown" });
    const stage = s.finality ?? "unknown";
    const l1Txid = stage === "l1_anchored" && s.code === 0 && /^[0-9a-f]{64}$/i.test(s.l1_settlement_txid ?? "") ? s.l1_settlement_txid! : null;
    const confirmed = Boolean(l1Txid) || stage === "committed" || stage === "epoch_closed" || Boolean(s.block_height);
    const body = {
      ok: true,
      status: stage === "failed" ? "failed" : confirmed ? "confirmed" : "pending",
      stage,
      blockNumber: s.block_height ?? null,
      l1Txid,
      mempoolUrl: l1Txid ? `https://mempool.space/signet/tx/${l1Txid}` : null,
    };
    statusCache.set(clean, { at: Date.now(), body });
    if (statusCache.size > 500) statusCache.delete(statusCache.keys().next().value!);
    return NextResponse.json(body);
  } catch {
    return NextResponse.json({ ok: true, status: "pending", stage: "unknown" });
  }
}

export async function POST(req: Request) {
  let body: { action?: string } = {};
  try {
    body = (await req.json()) as { action?: string };
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }

  const action = body.action;
  if (action !== "buy" && action !== "confess") {
    return NextResponse.json({ ok: false, error: "action must be 'buy' or 'confess'" }, { status: 400 });
  }

  const liveTriggerUrl = process.env.OMERTA_TRY_IT_URL;
  if (!liveTriggerUrl) {
    return NextResponse.json(
      { ok: false, unavailable: true, error: "Live actions unavailable: live Signet trigger service is not configured." },
      { status: 503 },
    );
  }

  // nginx overwrites X-Forwarded-For with $remote_addr; fall back to X-Real-IP
  const fwd = req.headers.get("x-forwarded-for");
  const ip = (fwd ? fwd.split(",").pop()!.trim() : req.headers.get("x-real-ip")) ?? "local";
  const limit = checkLimits(ip, action);
  if (!limit.ok) {
    return NextResponse.json(
      { ok: false, error: limit.error, retryAfterSeconds: limit.retryAfterSeconds },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  try {
    const r = await fetch(liveTriggerUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action }),
      signal: AbortSignal.timeout(25_000),
    });
    const data = (await r.json()) as {
      ok?: boolean;
      txHash?: string;
      pactHash?: string;
      payout?: string;
      membersCount?: number;
      error?: string;
      note?: string;
      blockNumber?: number;
      l1Txid?: string;
      paused?: boolean;
      noCartelsLeft?: boolean;
      network?: string;
      signal?: { asset?: string; priceUsd?: number; change24hPct?: number; volatilityBand?: string; source?: string; fallbackReason?: string };
    };
    if (!r.ok || !data.ok || !data.txHash) {
      return NextResponse.json(
        {
          ok: false,
          unavailable: true,
          paused: Boolean(data.paused),
          noCartelsLeft: Boolean(data.noCartelsLeft),
          network: data.network,
          error: data.error ?? "Live actions unavailable: the try-it trigger failed.",
          txHash: data.txHash ?? null,
        },
        { status: data.noCartelsLeft ? 409 : 503 },
      );
    }
    const clean = data.txHash.replace(/^0x/, "");
    const local = data.network === "local";
    return NextResponse.json({
      ok: true,
      mode: local ? "local-chain" : "live-signet",
      network: local ? "local" : "tachi",
      // an Anvil tx is mined when the trigger answers; a Tachi tx is tracked through tachi_txStatus
      status: local || data.blockNumber ? "confirmed" : "pending",
      action,
      txHash: clean,
      pactHash: data.pactHash ?? null,
      payout: data.payout ?? null,
      membersCount: data.membersCount ?? null,
      blockNumber: data.blockNumber ?? null,
      explorerUrl: local ? null : `https://signet.tachibtcscan.com/tx/${clean}`,
      l1Txid: data.l1Txid ?? null,
      mempoolUrl: data.l1Txid ? `https://mempool.space/signet/tx/${data.l1Txid}` : null,
      signal: data.signal ?? null,
      note: data.note ?? (action === "buy" ? "Live treasury purchase submitted to Tachi Signet." : "Live confession submitted to Tachi Signet."),
      visitorRemaining: limit.visitorRemaining,
      dailyRemaining: limit.dailyRemaining,
    });
  } catch {
    return NextResponse.json(
      { ok: false, unavailable: true, error: "Live actions unavailable: Signet trigger service is unreachable." },
      { status: 503 },
    );
  }
}
