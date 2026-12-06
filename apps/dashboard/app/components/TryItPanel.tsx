"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { short } from "../lib";
import { useOmerta } from "../providers";

const CONFESS_STEPS = [
  "Committing hash via Relayer 1… (~5 s)",
  "Waiting for commit block window… (~6 s)",
  "Revealing pact + receipts via Relayer 2… (~8 s)",
  "3 sellers convicted identically · Payout sent to fresh address…",
  "Anchoring verdict on Bitcoin L1…",
];

type TryResult = {
  ok: boolean;
  mode?: string;
  network?: string;
  status?: "pending" | "confirmed" | "failed";
  stage?: string;
  action?: string;
  txHash?: string | null;
  pactHash?: string | null;
  payout?: string | null;
  membersCount?: number | null;
  blockNumber?: number | null;
  explorerUrl?: string | null;
  l1Txid?: string | null;
  mempoolUrl?: string | null;
  note?: string;
  error?: string;
  paused?: boolean;
  noCartelsLeft?: boolean;
  visitorRemaining?: number;
  dailyRemaining?: number;
  signal?: { asset?: string; priceUsd?: number; change24hPct?: number; volatilityBand?: string; source?: string; fallbackReason?: string } | null;
};

export function TryItPanel() {
  const { evs, run1Evs } = useOmerta();
  const [busy, setBusy] = useState<"buy" | "confess" | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [res, setRes] = useState<TryResult | null>(null);
  const [noCartelsLeft, setNoCartelsLeft] = useState(false);
  const [local, setLocal] = useState(false);
  const [paused, setPaused] = useState(false);

  const latestVerdict = useMemo(() => {
    const v = [...evs].reverse().find((e) => e.event === "PactConvicted") ?? [...run1Evs].reverse().find((e) => e.event === "PactConvicted");
    if (!v) return null;
    const p = ([...evs, ...run1Evs]).find((e) => e.event === "PayoutCredited" && e.blockNumber >= v.blockNumber);
    return { pactHash: String(v.args.pactHash ?? ""), txHash: v.txHash, members: String(v.args.members ?? 3), payout: p ? String(p.args.payout ?? "") : null };
  }, [evs, run1Evs]);

  useEffect(() => {
    fetch("/api/try-it?health=1")
      .then((r) => r.json())
      .then((h: { ok?: boolean; network?: string; paused?: boolean; noCartelsLeft?: boolean }) => {
        if (!h.ok) return;
        setLocal(h.network === "local");
        setPaused(Boolean(h.paused));
        if (h.noCartelsLeft) setNoCartelsLeft(true);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (busy !== "confess") {
      setStepIdx(0);
      return;
    }
    const t = setInterval(() => setStepIdx((i) => Math.min(i + 1, CONFESS_STEPS.length - 1)), 4200);
    return () => clearInterval(t);
  }, [busy]);

  useEffect(() => {
    if (!res?.ok || !res.txHash || res.network === "local" || res.l1Txid || res.status === "failed") return;
    const t = setInterval(async () => {
      try {
        const r = await fetch(`/api/try-it?tx=${encodeURIComponent(res.txHash!)}`);
        if (!r.ok) return;
        const p = (await r.json()) as { status?: "pending" | "confirmed" | "failed"; stage?: string; l1Txid?: string | null; mempoolUrl?: string | null };
        setRes((cur) =>
          cur && cur.txHash === res.txHash
            ? { ...cur, status: p.status ?? cur.status, stage: p.stage ?? cur.stage, l1Txid: p.l1Txid ?? cur.l1Txid, mempoolUrl: p.mempoolUrl ?? cur.mempoolUrl }
            : cur,
        );
      } catch {
        // keep polling
      }
    }, 3500);
    return () => clearInterval(t);
  }, [res?.ok, res?.txHash, res?.status, res?.network, res?.l1Txid]);

  async function run(action: "buy" | "confess") {
    setBusy(action);
    try {
      const r = await fetch("/api/try-it", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await r.json()) as TryResult;
      if (data.noCartelsLeft) setNoCartelsLeft(true);
      if (data.network) setLocal(data.network === "local");
      if (data.paused !== undefined) setPaused(Boolean(data.paused));
      setRes(data);
    } catch (e) {
      setRes({ ok: false, error: e instanceof Error ? e.message : "Live actions unavailable" });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section id="try-it" className="panel" style={{ margin: "24px 0" }}>
      <div className="panel-head">
        <h2>{local ? "Try it on the local chain (Anvil, not Signet)" : "Try it live on Tachi Signet (no wallet required)"}</h2>
        <span className="mono tiny">
          {res?.visitorRemaining !== undefined
            ? `${res.visitorRemaining} remaining (visitor) · ${res.dailyRemaining} remaining today`
            : "Buy: 3/10m · Confess: 1/10m (8/day)"}
        </span>
      </div>
      <div style={{ padding: 18, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" className="btn btn-primary" disabled={busy !== null || paused} onClick={() => run("buy")}>
          {paused ? "Buy paused (low sats)" : busy === "buy" ? (local ? "Submitting local tx (~5 s)…" : "Submitting Signet tx (~5–10 s)…") : "Buy a signal (via Treasury)"}
        </button>
        <button type="button" className="btn btn-acid" disabled={busy !== null || noCartelsLeft || paused} onClick={() => run("confess")}>
          {noCartelsLeft ? "No cartels left" : paused ? "Confess paused (low sats)" : busy === "confess" ? CONFESS_STEPS[stepIdx] : "Turn in the cartel (Confess)"}
        </button>
        <span className="small muted">Relayers pay gas via ERC-2771 forwarder. Expected wait: ~5–10 s (buy), ~15–25 s (confess).</span>
      </div>

      {busy === "confess" && (
        <div style={{ padding: "0 18px 14px", fontSize: 12 }} className="mono">
          {CONFESS_STEPS.map((label, i) => (
            <span key={label} className={`pill ${i < stepIdx ? "pill-ok" : ""}`} style={{ marginRight: 6, marginBottom: 4, opacity: i > stepIdx ? 0.45 : 1 }}>
              {i < stepIdx ? "✓ " : i === stepIdx ? "→ " : ""}
              {label}
            </span>
          ))}
        </div>
      )}

      {(paused || noCartelsLeft) && !res && latestVerdict && (
        <div style={{ padding: "0 18px 18px", fontSize: 13 }} className="mono">
          <div style={{ padding: 12, border: "1px solid var(--line)", background: "rgba(255,255,255,0.55)", display: "grid", gap: 6 }}>
            <div>
              <span className="pill">{paused ? "PAUSED (LOW RELAYER SATS)" : "NO CARTELS LEFT"}</span> Latest verified Signet conviction:
            </div>
            <div>
              Pact {short(latestVerdict.pactHash)} · {latestVerdict.members} members convicted identically
              {latestVerdict.payout ? ` · payout ${short(latestVerdict.payout)}` : ""}
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <a href={`https://signet.tachibtcscan.com/tx/${latestVerdict.txHash}`} target="_blank" rel="noreferrer">
                View verdict tx ↗
              </a>
              <Link href={`/verify?pact=${latestVerdict.pactHash}`} className="btn btn-ghost" style={{ padding: "4px 10px", fontSize: 12 }}>
                Verify this verdict →
              </Link>
            </div>
          </div>
        </div>
      )}

      {res && (
        <div style={{ padding: "0 18px 18px", fontSize: 13 }} className="mono">
          {!res.ok ? (
            <div style={{ display: "grid", gap: 8 }}>
              <div className="pill pill-bad" style={{ whiteSpace: "normal", overflowWrap: "anywhere", height: "auto", lineHeight: 1.5 }}>
                {res.error ?? "Live actions unavailable"}
              </div>
              {latestVerdict && (paused || noCartelsLeft) && (
                <div>
                  Latest Signet verdict:{" "}
                  <Link href={`/verify?pact=${latestVerdict.pactHash}`}>Verify {short(latestVerdict.pactHash)} →</Link>
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: "grid", gap: 8 }}>
              <div>
                <span className={`pill ${res.status === "confirmed" ? "pill-ok" : ""}`}>
                  {res.network === "local"
                    ? "MINED ON LOCAL CHAIN"
                    : res.status === "confirmed"
                      ? `CONFIRMED ON SIGNET${res.stage && res.stage !== "unknown" ? ` · ${res.stage}` : ""}`
                      : "PENDING ON TACHI…"}
                </span>{" "}
                {res.note}
              </div>
              {res.action === "confess" && (
                <div style={{ padding: 12, border: "1px solid var(--ink)", background: "rgba(200,255,0,0.12)", display: "grid", gap: 6 }}>
                  <div>
                    <b>{res.membersCount ?? 3} members convicted identically</b> (confessor included; public bond slash + delist)
                  </div>
                  {res.payout && <div>Fresh payout address (unlinked): {res.payout}</div>}
                  {res.pactHash && (
                    <div>
                      <Link href={`/verify?pact=${res.pactHash}`} className="btn btn-primary" style={{ padding: "6px 12px", fontSize: 12 }}>
                        Verify this verdict →
                      </Link>
                    </div>
                  )}
                </div>
              )}
              {res.txHash && res.network === "local" && <div>Local tx: {short(res.txHash)} (local chain, no explorer)</div>}
              {res.txHash && res.network !== "local" && (
                <div>
                  Tachi tx:{" "}
                  <a href={res.explorerUrl ?? `https://signet.tachibtcscan.com/tx/${res.txHash}`} target="_blank" rel="noreferrer">
                    {short(res.txHash)}
                  </a>
                  {res.blockNumber ? ` (block ${res.blockNumber})` : ""}
                </div>
              )}
              {res.signal && (
                <div>
                  Signal: {res.signal.asset ?? "BTC"} ${Number(res.signal.priceUsd ?? 0).toLocaleString("en-US")} ({Number(res.signal.change24hPct ?? 0) >= 0 ? "+" : ""}
                  {res.signal.change24hPct}% 24h, volatility {res.signal.volatilityBand}){" "}
                  {res.signal.source === "coingecko" ? (
                    <span className="pill pill-ok">source: CoinGecko (live)</span>
                  ) : (
                    <span className="pill" title={res.signal.fallbackReason ?? "LIVE_SIGNAL is off"}>
                      source: synthetic{res.signal.fallbackReason ? " (CoinGecko unavailable)" : ""}
                    </span>
                  )}
                </div>
              )}
              {res.l1Txid && (
                <div>
                  Anchored on Bitcoin:{" "}
                  <a href={res.mempoolUrl ?? `https://mempool.space/signet/tx/${res.l1Txid}`} target="_blank" rel="noreferrer">
                    {short(res.l1Txid)}
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
