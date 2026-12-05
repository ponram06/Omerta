import { NextResponse } from "next/server";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_VISITOR = 3;
const DAILY_CAP = Number(process.env.TRY_IT_DAILY_CAP ?? 25);
const TACHI_RPC = process.env.TACHI_RPC_URL ?? "https://rpc-signet.tachibtc.com";

const visitorHits = new Map<string, number[]>();
let dailyState = { day: new Date().toISOString().slice(0, 10), count: 0 };

function checkLimits(ip: string): { ok: true; visitorRemaining: number; dailyRemaining: number } | { ok: false; error: string; retryAfterSeconds: number } {
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  if (dailyState.day !== today) dailyState = { day: today, count: 0 };

  if (dailyState.count >= DAILY_CAP) {
    return { ok: false, error: `Live actions unavailable: daily Signet cap (${DAILY_CAP}/day) reached. Resets at 00:00 UTC.`, retryAfterSeconds: 3600 };
  }

  const recent = (visitorHits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_VISITOR) {
    const oldest = recent[0]!;
    const retryAfterSeconds = Math.max(1, Math.ceil((WINDOW_MS - (now - oldest)) / 1000));
    visitorHits.set(ip, recent);
    return {
      ok: false,
      error: `Rate limit reached (${MAX_PER_VISITOR} actions per 10 minutes per visitor). Try again in ${retryAfterSeconds}s.`,
      retryAfterSeconds,
    };
  }

  recent.push(now);
  visitorHits.set(ip, recent);
  dailyState.count += 1;

  return {
    ok: true,
    visitorRemaining: MAX_PER_VISITOR - recent.length,
    dailyRemaining: DAILY_CAP - dailyState.count,
  };
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const tx = url.searchParams.get("tx")?.trim();
  if (!tx || !/^(0x)?[0-9a-fA-F]{64}$/.test(tx)) {
    return NextResponse.json({ ok: false, error: "Invalid tx hash" }, { status: 400 });
  }
  const clean = tx.replace(/^0x/, "");
  try {
    const r = await fetch(`${TACHI_RPC.replace(/\/$/, "")}/tachi_txStatus?txHash=${clean}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) return NextResponse.json({ ok: true, status: "pending" });
    const data = (await r.json()) as { result?: { status?: string; stage?: string; l1_txid?: string; l1Txid?: string; block_height?: number } };
    const info = data.result ?? (data as unknown as { status?: string; stage?: string; l1_txid?: string; l1Txid?: string; block_height?: number });
    const l1Txid = info.l1_txid ?? info.l1Txid ?? null;
    const stage = info.stage ?? info.status ?? "pending";
    const confirmed = Boolean(info.block_height) || stage === "confirmed" || stage === "settled" || Boolean(l1Txid);
    return NextResponse.json({
      ok: true,
      status: confirmed ? "confirmed" : "pending",
      stage,
      l1Txid,
      mempoolUrl: l1Txid ? `https://mempool.space/signet/tx/${l1Txid}` : null,
    });
  } catch {
    return NextResponse.json({ ok: true, status: "pending" });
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

  const fwd = req.headers.get("x-forwarded-for");
  const ip = (fwd ? fwd.split(",")[0]!.trim() : req.headers.get("x-real-ip")) ?? "local";
  const limit = checkLimits(ip);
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
    const data = (await r.json()) as { ok?: boolean; txHash?: string; error?: string; note?: string; blockNumber?: number; l1Txid?: string };
    if (!r.ok || !data.ok || !data.txHash) {
      return NextResponse.json(
        { ok: false, unavailable: true, error: data.error ?? "Live actions unavailable: Signet trigger failed." },
        { status: 503 },
      );
    }
    const clean = data.txHash.replace(/^0x/, "");
    return NextResponse.json({
      ok: true,
      mode: "live-signet",
      status: data.blockNumber ? "confirmed" : "pending",
      action,
      txHash: clean,
      blockNumber: data.blockNumber ?? null,
      explorerUrl: `https://signet.tachibtcscan.com/tx/${clean}`,
      l1Txid: data.l1Txid ?? null,
      mempoolUrl: data.l1Txid ? `https://mempool.space/signet/tx/${data.l1Txid}` : null,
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
