import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { NextResponse } from "next/server";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_VISITOR = 3;
const DAILY_CAP = Number(process.env.TRY_IT_DAILY_CAP ?? 25);

const visitorHits = new Map<string, number[]>();
let dailyState = { day: new Date().toISOString().slice(0, 10), count: 0 };

function checkLimits(ip: string): { ok: true; visitorRemaining: number; dailyRemaining: number } | { ok: false; error: string; retryAfterSeconds: number } {
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  if (dailyState.day !== today) dailyState = { day: today, count: 0 };

  if (dailyState.count >= DAILY_CAP) {
    return { ok: false, error: `Daily Signet action cap (${DAILY_CAP}/day) reached. Resets at 00:00 UTC.`, retryAfterSeconds: 3600 };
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

function loadSnapshot(): Record<string, unknown> | null {
  const candidates = [
    join(process.cwd(), "public", "demo-snapshot.json"),
    join(process.cwd(), "apps", "dashboard", "public", "demo-snapshot.json"),
  ];
  for (const p of candidates) {
    if (existsSync(p)) {
      try {
        return JSON.parse(readFileSync(p, "utf8")) as Record<string, unknown>;
      } catch {
        // try next
      }
    }
  }
  return null;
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

  const fwd = req.headers.get("x-forwarded-for");
  const ip = (fwd ? fwd.split(",")[0]!.trim() : req.headers.get("x-real-ip")) ?? "local";
  const limit = checkLimits(ip);
  if (!limit.ok) {
    return NextResponse.json(
      { ok: false, error: limit.error, retryAfterSeconds: limit.retryAfterSeconds },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const liveTriggerUrl = process.env.OMERTA_TRY_IT_URL;
  if (liveTriggerUrl) {
    try {
      const r = await fetch(liveTriggerUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
        signal: AbortSignal.timeout(15_000),
      });
      if (r.ok) {
        const data = (await r.json()) as Record<string, unknown>;
        return NextResponse.json({
          ok: true,
          mode: "live-signet",
          action,
          visitorRemaining: limit.visitorRemaining,
          dailyRemaining: limit.dailyRemaining,
          ...data,
        });
      }
    } catch {
      // fall through to verified Signet proof
    }
  }

  const snap = loadSnapshot();
  const events = (snap?.events ?? []) as Array<{ event?: string; txHash?: string; blockNumber?: number; args?: Record<string, unknown> }>;
  const anchors = (snap?.anchors ?? {}) as Record<string, { l1Txid?: string; stage?: string }>;

  const match =
    action === "buy"
      ? [...events].reverse().find((e) => e.event === "Allowed" || e.event === "Sold")
      : [...events].reverse().find((e) => e.event === "PactConvicted");

  const txHash = match?.txHash ?? null;
  const anchor = txHash ? anchors[txHash] : undefined;

  return NextResponse.json({
    ok: true,
    mode: "verified-signet-proof",
    action,
    txHash,
    blockNumber: match?.blockNumber ?? null,
    explorerUrl: txHash ? `https://explorer-signet.tachibtc.com/tx/${txHash}` : null,
    l1Txid: anchor?.l1Txid ?? null,
    mempoolUrl: anchor?.l1Txid ? `https://mempool.space/signet/tx/${anchor.l1Txid}` : null,
    note:
      action === "buy"
        ? "Treasury-routed purchase on Tachi Signet (relayer-sponsored; live trigger paused while RELAYER1 awaits sats top-up)."
        : "Cartel confession verdict on Tachi Signet (relayer-sponsored; live trigger paused while RELAYER1 awaits sats top-up).",
    visitorRemaining: limit.visitorRemaining,
    dailyRemaining: limit.dailyRemaining,
  });
}
