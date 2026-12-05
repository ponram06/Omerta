"use client";
import { useState } from "react";
import { short } from "../lib";

type TryResult = {
  ok: boolean;
  mode?: string;
  action?: string;
  txHash?: string | null;
  blockNumber?: number | null;
  explorerUrl?: string | null;
  l1Txid?: string | null;
  mempoolUrl?: string | null;
  note?: string;
  error?: string;
  visitorRemaining?: number;
  dailyRemaining?: number;
};

export function TryItPanel() {
  const [busy, setBusy] = useState<"buy" | "confess" | null>(null);
  const [res, setRes] = useState<TryResult | null>(null);

  async function run(action: "buy" | "confess") {
    setBusy(action);
    try {
      const r = await fetch("/api/try-it", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await r.json()) as TryResult;
      setRes(data);
    } catch (e) {
      setRes({ ok: false, error: e instanceof Error ? e.message : "Request failed" });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="panel" style={{ margin: "24px 0" }}>
      <div className="panel-head">
        <h2>Try it on Signet (no wallet required)</h2>
        <span className="mono tiny">
          {res?.visitorRemaining !== undefined
            ? `${res.visitorRemaining}/3 visitor · ${res.dailyRemaining}/25 daily`
            : "Rate-limited: 3/10m per visitor · 25/day cap"}
        </span>
      </div>
      <div style={{ padding: 18, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy !== null}
          onClick={() => run("buy")}
        >
          {busy === "buy" ? "Routing through Treasury…" : "Buy a signal (via Treasury)"}
        </button>
        <button
          type="button"
          className="btn btn-acid"
          disabled={busy !== null}
          onClick={() => run("confess")}
        >
          {busy === "confess" ? "Submitting confession…" : "Turn in the cartel (Confess)"}
        </button>
        <span className="small muted">Relayers pay gas via ERC-2771 forwarder.</span>
      </div>

      {res && (
        <div style={{ padding: "0 18px 18px", fontSize: 13 }} className="mono">
          {!res.ok ? (
            <div className="pill pill-bad">{res.error ?? "Action failed"}</div>
          ) : (
            <div style={{ display: "grid", gap: 6 }}>
              <div>
                <span className="pill pill-ok">{res.mode === "live-signet" ? "LIVE SIGNET TX" : "VERIFIED SIGNET TX"}</span>{" "}
                {res.note}
              </div>
              {res.txHash && (
                <div>
                  Tachi tx:{" "}
                  <a href={res.explorerUrl ?? "#"} target="_blank" rel="noreferrer">
                    {short(res.txHash)}
                  </a>
                  {res.blockNumber ? ` (block ${res.blockNumber})` : ""}
                </div>
              )}
              {res.l1Txid && (
                <div>
                  Anchored on Bitcoin:{" "}
                  <a href={res.mempoolUrl ?? "#"} target="_blank" rel="noreferrer">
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
