"use client";
import { useEffect, useState } from "react";
import { short } from "../lib";

type TryResult = {
  ok: boolean;
  mode?: string;
  network?: string;
  status?: "pending" | "confirmed" | "failed";
  stage?: string;
  action?: string;
  txHash?: string | null;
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
  const [busy, setBusy] = useState<"buy" | "confess" | null>(null);
  const [res, setRes] = useState<TryResult | null>(null);
  const [noCartelsLeft, setNoCartelsLeft] = useState(false);
  const [local, setLocal] = useState(false);
  const [paused, setPaused] = useState(false);

  // learn the network and the trigger's state on load, not only after the first click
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
    <section className="panel" style={{ margin: "24px 0" }}>
      <div className="panel-head">
        <h2>{local ? "Try it on the local chain (Anvil, not Signet)" : "Try it live on Tachi Signet (no wallet required)"}</h2>
        <span className="mono tiny">
          {res?.visitorRemaining !== undefined
            ? `${res.visitorRemaining}/3 visitor · ${res.dailyRemaining}/25 daily`
            : "Rate-limited: 3/10m per visitor · 25/day cap"}
        </span>
      </div>
      <div style={{ padding: 18, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" className="btn btn-primary" disabled={busy !== null} onClick={() => run("buy")}>
          {busy === "buy" ? (local ? "Submitting local tx…" : "Submitting Signet tx…") : "Buy a signal (via Treasury)"}
        </button>
        <button type="button" className="btn btn-acid" disabled={busy !== null || noCartelsLeft} onClick={() => run("confess")}>
          {noCartelsLeft ? "No cartels left" : busy === "confess" ? "Submitting confession…" : "Turn in the cartel (Confess)"}
        </button>
        <span className="small muted">Relayers pay gas via ERC-2771 forwarder. Every click submits a new {local ? "local-chain" : "Signet"} tx.</span>
      </div>
      {paused && !res && (
        <p className="small" style={{ margin: "12px 0 0", color: "var(--ink-2)" }}>
          Live actions are paused right now: the relayers that pay gas are low on sats. The recorded runs on this page are unaffected.
        </p>
      )}

      {res && (
        <div style={{ padding: "0 18px 18px", fontSize: 13 }} className="mono">
          {!res.ok ? (
            <div className="pill pill-bad" style={{ whiteSpace: "normal", overflowWrap: "anywhere", height: "auto", lineHeight: 1.5 }}>{res.error ?? "Live actions unavailable"}</div>
          ) : (
            <div style={{ display: "grid", gap: 6 }}>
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
