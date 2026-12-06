"use client";
// Verdict verifier: paste any pact hash to re-check signatures, harm test, receipts, and Bitcoin L1 anchoring from chain data.
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { Footer } from "../components/Nav";
import { type Any, type Ev, nameBook, omt, short } from "../lib";
import { type VerifyReport, verifyPact } from "./check";
import { useOmerta } from "../providers";

const lc = (v: unknown) => String(v ?? "").toLowerCase();

function VerifyInner() {
  const { d, evs, run1, run1Evs } = useOmerta();
  const params = useSearchParams();
  const nm = useMemo(() => {
    const n2 = nameBook(d);
    const n1 = nameBook(run1);
    return (a: unknown) => {
      const v = n2(a);
      return v.includes("…") ? n1(a) : v;
    };
  }, [d, run1]);

  const knownPacts = useMemo(() => {
    const seen = new Map<string, { pactHash: string; members: string[]; verdict?: Ev; joinedAt: number; runLabel: string }>();
    for (const [label, list] of [
      ["Run 2 (live)", evs],
      ["Run 1 (5 Dec)", run1Evs],
    ] as const) {
      for (const e of list) {
        const h = e.args?.pactHash as string | undefined;
        if (!h) continue;
        if (e.event === "PactJoined" || e.event === "PactConvicted" || e.event === "Convicted") {
          const cur = seen.get(h) ?? { pactHash: h, members: [], joinedAt: e.blockNumber, runLabel: label };
          if (e.event === "PactJoined" && e.contract !== "RetaliatingCartel") {
            const m = String(e.args.member);
            if (!cur.members.includes(m)) cur.members.push(m);
          }
          if (e.event === "PactConvicted") cur.verdict = e;
          cur.joinedAt = Math.min(cur.joinedAt, e.blockNumber);
          seen.set(h, cur);
        }
      }
    }
    return [...seen.values()].sort((a, b) => b.joinedAt - a.joinedAt);
  }, [evs, run1Evs]);

  const initialQuery = params.get("pact") ?? "";
  const [input, setInput] = useState(initialQuery);
  useEffect(() => {
    if (initialQuery) setInput(initialQuery);
    else if (!input && knownPacts[0]) setInput(knownPacts[0].pactHash);
  }, [initialQuery, knownPacts]);

  const target = input.trim().toLowerCase();

  const run = useMemo(() => {
    if (!target) return null;
    const inRun2 = evs.some((e) => lc(e.args?.pactHash) === target);
    const inRun1 = !inRun2 && run1Evs.some((e) => lc(e.args?.pactHash) === target);
    return {
      evs: inRun2 ? evs : inRun1 ? run1Evs : evs,
      data: inRun2 ? d : inRun1 ? run1 : d,
      label: inRun2 ? (d?.network === "tachi" ? "Signet run 2 (0xd250…)" : "local chain") : inRun1 ? "Signet run 1 (0x77ce…)" : (d?.network ?? "chain"),
      found: inRun2 || inRun1,
    };
  }, [target, evs, run1Evs, d, run1]);

  const [report, setReport] = useState<VerifyReport | null>(null);
  useEffect(() => {
    let stop = false;
    setReport(null);
    if (!run?.found) return;
    void verifyPact(target, run.data, run.evs).then((r) => {
      if (!stop) setReport(r);
    });
    return () => {
      stop = true;
    };
  }, [run, target]);

  // Bitcoin anchoring: the snapshot's stored status, re-checked live through tachi_txStatus
  const verdictTx = report?.verdict?.txHash;
  const payoutEv = useMemo(
    () => (report?.verdict ? run?.evs.find((e) => e.event === "PayoutCredited" && e.txHash === report.verdict!.txHash) : undefined),
    [report, run],
  );
  const onTachi = run?.data?.network === "tachi";
  const [live, setLive] = useState<Record<string, { stage?: string; l1Txid?: string | null }>>({});
  useEffect(() => {
    if (!onTachi || !verdictTx) return;
    let stop = false;
    void fetch(`/api/try-it?tx=${encodeURIComponent(verdictTx)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((p: { stage?: string; l1Txid?: string | null } | null) => {
        if (!stop && p && p.stage && p.stage !== "unknown") setLive((cur) => ({ ...cur, [verdictTx]: p }));
      })
      .catch(() => {});
    return () => {
      stop = true;
    };
  }, [onTachi, verdictTx]);
  const stored = verdictTx ? run?.data?.anchors?.[verdictTx] : undefined;
  const now = verdictTx ? live[verdictTx] : undefined;

  return (
    <div className="page doc">
      <header className="doc-head">
        <div className="eyebrow mono">
          <i className="dot" /> VERDICT VERIFIER
        </div>
        <h1>Verify any pact from chain evidence.</h1>
        <p className="lead">
          Paste a pact hash to independently re-check member signatures, the 1.05x harm test, floor-price sale receipts, and Bitcoin L1 anchoring.
        </p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 22 }}>
          <input
            aria-label="Pact hash"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="0x... pact hash"
            className="mono"
            style={{
              flex: "1 1 360px",
              padding: "12px 14px",
              border: "1px solid var(--ink)",
              background: "rgba(255,255,255,0.75)",
              fontSize: 13,
            }}
          />
          {knownPacts.slice(0, 4).map((p) => (
            <button
              key={p.pactHash}
              type="button"
              onClick={() => setInput(p.pactHash)}
              className={`btn mono ${lc(p.pactHash) === target ? "btn-primary" : "btn-ghost"}`}
              style={{ fontSize: 12 }}
            >
              {short(p.pactHash)} · {p.runLabel} {p.verdict ? "· CONVICTED" : ""}
            </button>
          ))}
        </div>
      </header>

      {!run?.found ? (
        <section className="case" style={{ padding: 28 }}>
          <p className="empty">
            {target ? `No pact matching ${short(target)} found in the loaded snapshots.` : "Enter or select a pact hash above to verify."}
          </p>
        </section>
      ) : !report ? (
        <section className="case" style={{ padding: 28 }}>
          <p className="empty">Re-checking signatures…</p>
        </section>
      ) : (
        <article className="case">
          <div className="case-head">
            <div>
              <div className="mono tiny">PACT HASH · {run.label}</div>
              <h2 className="mono" style={{ fontSize: 18, wordBreak: "break-all" }}>
                {target}
              </h2>
            </div>
            <span className={`pill ${report.verdict ? "pill-ok" : "pill-bad"}`}>
              {report.verdict ? "CONVICTED ON-CHAIN" : report.rejected ? "REVEAL REJECTED" : "NO VERDICT"}
            </span>
          </div>

          <div className="case-grid">
            <section>
              <h3>1 · Signatures &amp; harm test</h3>
              <ul className="timeline">
                <li>
                  <span className="mono">{report.termsFound ? "PASS" : "N/A"}</span>
                  <b>
                    {report.termsFound
                      ? "Pact terms from the back room hash (EIP-712, OmertaCourt v2) to this pact hash"
                      : "Pact terms are not in this run's back-room record, so signatures and the harm test cannot be re-checked here"}
                  </b>
                </li>
                {report.termsFound && (
                  <li>
                    <span className="mono">{report.allSigned ? "PASS" : "FAIL"}</span>
                    <b>
                      {report.members.filter((m) => m.signed).length}/{report.members.length} member signatures recover to the members
                    </b>
                  </li>
                )}
                {report.terms && (
                  <li>
                    <span className="mono">FLOOR</span>
                    <b>
                      {omt(report.terms.floor)} OMT, rounds {String(report.terms.fromRound)}–{String(report.terms.toRound)}
                    </b>
                  </li>
                )}
                {report.terms && (
                  <li>
                    <span className="mono">{report.harmPassed === undefined ? "N/A" : report.harmPassed ? "PASS" : "FAIL"}</span>
                    <b>
                      {report.ref === undefined
                        ? `Reference for round ${String(report.terms.fromRound)} not in the event record`
                        : `Harm test: ${omt(report.terms.floor)} ≥ 1.05 × ${omt(report.ref)} (reference at round ${String(report.terms.fromRound)}) = ${omt(report.harmLimit)}`}
                    </b>
                  </li>
                )}
              </ul>
            </section>

            <section>
              <h3>2 · Corroborating sale receipts</h3>
              <ul className="members">
                {report.members.map((m) => (
                  <li key={m.address}>
                    <span>
                      <b>{nm(m.address)}</b> <i className="mono">{short(m.address)}</i>
                    </span>
                    <span className="mono" style={{ fontSize: 12 }}>
                      {report.terms
                        ? `${m.receipts.length} qualifying receipt${m.receipts.length === 1 ? "" : "s"} ≥ floor${m.corroborated ? " · CORROBORATED" : ""}`
                        : "terms unknown"}
                      {m.signed === true ? " · SIGNED" : m.signed === false ? " · NO VALID SIGNATURE" : ""}
                    </span>
                    <span className={`pill ${m.convicted ? "pill-ok" : "pill-bad"}`}>
                      {m.convicted ? `CONVICTED (-${omt(m.slashed)})` : "NOT CONVICTED"}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="case-grid" style={{ borderTop: "1px solid var(--line)" }}>
            <section>
              <h3>3 · Bitcoin L1 anchoring</h3>
              {onTachi ? (
                <ul className="timeline">
                  <li>
                    <span className="mono">VERDICT</span>
                    <b>
                      {now?.l1Txid || stored?.l1Txid ? (
                        <>
                          Anchored on Bitcoin ·{" "}
                          <a href={`https://mempool.space/signet/tx/${now?.l1Txid ?? stored?.l1Txid}`} target="_blank" rel="noreferrer" className="mono">
                            {short(String(now?.l1Txid ?? stored?.l1Txid))}
                          </a>
                          {now?.l1Txid ? " (re-checked now via tachi_txStatus)" : " (from the snapshot)"}
                        </>
                      ) : (
                        `Settlement stage: ${now?.stage ?? stored?.stage ?? "pending"}`
                      )}
                    </b>
                  </li>
                  {now?.l1Txid && stored?.l1Txid && now.l1Txid !== stored.l1Txid && (
                    <li>
                      <span className="mono">NOTE</span>
                      <b>
                        The snapshot recorded L1 txid {short(stored.l1Txid)}; Tachi now reports {short(now.l1Txid)} as the settlement that covers this tx.
                      </b>
                    </li>
                  )}
                  {payoutEv && (
                    <li>
                      <span className="mono">PAYOUT</span>
                      <b>{omt(payoutEv.args?.amount)} OMT credited in the verdict tx</b>
                    </li>
                  )}
                </ul>
              ) : (
                <p className="empty">Local chain run: no Bitcoin anchoring.</p>
              )}
            </section>
            <section>
              <h3>4 · Raw verdict event</h3>
              {report.verdict ? (
                <div className="mono" style={{ fontSize: 12, lineHeight: 1.7 }}>
                  <div>Block: {report.verdict.blockNumber}</div>
                  <div style={{ wordBreak: "break-all" }}>
                    Tx:{" "}
                    {onTachi ? (
                      <a href={`https://signet.tachibtcscan.com/tx/${report.verdict.txHash.replace(/^0x/, "")}`} target="_blank" rel="noreferrer">
                        {report.verdict.txHash}
                      </a>
                    ) : (
                      report.verdict.txHash
                    )}
                  </div>
                  <div>
                    <Link href="/court">Back to Court Docket →</Link>
                  </div>
                </div>
              ) : (
                <p className="empty">No PactConvicted event recorded for this hash.</p>
              )}
            </section>
          </div>
        </article>
      )}

      <Footer />
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={<div className="page doc"><p className="empty">Loading verifier…</p></div>}>
      <VerifyInner />
    </Suspense>
  );
}
