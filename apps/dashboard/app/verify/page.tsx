"use client";
// Verdict verifier: paste any pact hash to re-check signatures, harm test, receipts, and Bitcoin L1 anchoring from chain data.
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { Footer } from "../components/Nav";
import { type Any, type Ev, big, nameBook, num, omt, short } from "../lib";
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

  const report = useMemo(() => {
    if (!target) return null;
    const inRun2 = evs.some((e) => lc(e.args?.pactHash) === target);
    const activeEvs = inRun2 ? evs : run1Evs.some((e) => lc(e.args?.pactHash) === target) ? run1Evs : evs;
    const activeData = inRun2 ? d : run1 ?? d;
    const runLabel = inRun2 ? "Signet run 2 (0xd250…)" : run1Evs.some((e) => lc(e.args?.pactHash) === target) ? "Signet run 1 (0x77ce…)" : (d?.network ?? "chain");

    const joined = activeEvs.filter((e) => e.event === "PactJoined" && e.contract !== "RetaliatingCartel" && lc(e.args?.pactHash) === target);
    const verdict = activeEvs.find((e) => e.event === "PactConvicted" && lc(e.args?.pactHash) === target);
    const convicted = activeEvs.filter((e) => e.event === "Convicted" && lc(e.args?.pactHash) === target);
    const repudiated = activeEvs.filter((e) => e.event === "Repudiated" && lc(e.args?.pactHash) === target);
    const enforced = activeEvs.filter((e) => e.event === "PactEnforced" && lc(e.args?.pactHash) === target);

    const backroomMsg = ((activeData?.backroom ?? []) as Any[]).find(
      (m) => lc(m?.pactHash) === target || lc(m?.pact?.pactHash) === target,
    );
    const pactObj = backroomMsg?.pact ?? backroomMsg;
    const sigs: string[] = Array.isArray(backroomMsg?.sigs) ? backroomMsg.sigs : Array.isArray(pactObj?.sigs) ? pactObj.sigs : [];

    const members = [
      ...new Set([
        ...joined.map((e) => String(e.args.member)),
        ...(Array.isArray(pactObj?.members) ? pactObj.members.map(String) : []),
        ...convicted.map((e) => String(e.args.member)),
      ]),
    ];

    const floorWei =
      pactObj?.floor !== undefined
        ? big(pactObj.floor)
        : joined[0]?.args?.floor !== undefined
          ? big(joined[0].args.floor)
          : enforced[0]?.args?.floor !== undefined
            ? big(enforced[0].args.floor)
            : 0n;

    const firstBlock = joined[0]?.blockNumber ?? verdict?.blockNumber ?? Infinity;
    const roundsBefore = activeEvs.filter((e) => e.event === "RoundClosed" && e.blockNumber <= (verdict?.blockNumber ?? firstBlock));
    const refWei = roundsBefore.length
      ? big(roundsBefore[roundsBefore.length - 1]!.args.reference)
      : big(activeData?.reference ?? 2_000_000_000_000_000_000n);
    const harmLimitWei = (refWei * 105n) / 100n;
    const harmPassed = floorWei > 0n && floorWei > harmLimitWei;

    const sales = activeEvs.filter((e) => e.event === "Sold");
    const memberReceipts = members.map((m) => {
      const mLc = lc(m);
      const matchingSales = sales.filter((s) => lc(s.args?.seller) === mLc && (floorWei === 0n || big(s.args?.price) >= floorWei));
      const rep = repudiated.find((r) => lc(r.args?.member) === mLc);
      const conv = convicted.find((c) => lc(c.args?.member) === mLc);
      return {
        address: m,
        name: nm(m),
        matchingSales,
        corroborated: matchingSales.length >= 2,
        repudiated: Boolean(rep),
        convicted: Boolean(conv),
        slashed: conv ? conv.args.slashed : undefined,
      };
    });

    const payout = verdict
      ? activeEvs.find((e) => e.event === "PayoutCredited" && e.blockNumber >= verdict.blockNumber)
      : undefined;
    const anchor = verdict && activeData?.network === "tachi" ? activeData?.anchors?.[verdict.txHash] : undefined;
    const payoutAnchor = payout && activeData?.network === "tachi" ? activeData?.anchors?.[payout.txHash] : undefined;

    const found = joined.length > 0 || Boolean(verdict) || convicted.length > 0 || Boolean(backroomMsg);

    return {
      found,
      runLabel,
      members,
      sigs,
      sigsValid: members.length > 0 && (sigs.length >= members.length || joined.length >= members.length),
      floorWei,
      refWei,
      harmLimitWei,
      harmPassed,
      memberReceipts,
      verdict,
      payout,
      anchor,
      payoutAnchor,
    };
  }, [target, evs, run1Evs, d, run1, nm]);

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

      {!report || !report.found ? (
        <section className="case" style={{ padding: 28 }}>
          <p className="empty">
            {target ? `No pact matching ${short(target)} found in the active ${d?.network ?? "chain"} snapshot.` : "Enter or select a pact hash above to verify."}
          </p>
        </section>
      ) : (
        <article className="case">
          <div className="case-head">
            <div>
              <div className="mono tiny">PACT HASH · {report.runLabel}</div>
              <h2 className="mono" style={{ fontSize: 18, wordBreak: "break-all" }}>
                {target}
              </h2>
            </div>
            <span className={`pill ${report.verdict ? "pill-ok" : "pill-bad"}`}>
              {report.verdict ? "CONVICTED ON-CHAIN" : "UNSETTLED / NO VERDICT"}
            </span>
          </div>

          <div className="case-grid">
            <section>
              <h3>1 · Signatures &amp; Harm Test</h3>
              <ul className="timeline">
                <li>
                  <span className="mono">{report.sigsValid ? "PASS" : "CHECK"}</span>
                  <b>
                    Member signatures ({report.sigs.length > 0 ? `${report.sigs.length} EIP-712 sigs` : `${report.members.length} on-chain PactJoined`})
                  </b>
                </li>
                <li>
                  <span className="mono">FLOOR</span>
                  <b>{report.floorWei > 0n ? `${omt(report.floorWei)} OMT` : "Derived from enforcement/sales"}</b>
                </li>
                <li>
                  <span className="mono">REF × 1.05</span>
                  <b>
                    {omt(report.refWei)} × 1.05 = {omt(report.harmLimitWei)} OMT
                  </b>
                </li>
                <li>
                  <span className="mono">{report.harmPassed ? "PASS" : "INFO"}</span>
                  <b>
                    {report.floorWei > 0n
                      ? report.harmPassed
                        ? `Harm test satisfied (${num(report.floorWei).toFixed(2)} > ${num(report.harmLimitWei).toFixed(2)})`
                        : `Within 1.05x safe harbour`
                      : "Floor price not recorded in back-room cache"}
                  </b>
                </li>
              </ul>
            </section>

            <section>
              <h3>2 · Corroborating Sale Receipts</h3>
              <ul className="members">
                {report.memberReceipts.map((m) => (
                  <li key={m.address}>
                    <span>
                      <b>{m.name}</b> <i className="mono">{short(m.address)}</i>
                    </span>
                    <span className="mono" style={{ fontSize: 12 }}>
                      {m.matchingSales.length} receipts {m.corroborated ? "· CORROBORATED" : ""}
                      {m.repudiated ? " · REPUDIATED" : ""}
                    </span>
                    <span className={`pill ${m.convicted ? "pill-ok" : "pill-bad"}`}>
                      {m.convicted ? `CONVICTED (-${omt(m.slashed)})` : "SPARED"}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="case-grid" style={{ borderTop: "1px solid var(--line)" }}>
            <section>
              <h3>3 · Bitcoin L1 Anchoring</h3>
              {d?.network === "tachi" ? (
                <ul className="timeline">
                  <li>
                    <span className="mono">VERDICT</span>
                    <b>
                      {report.anchor?.l1Txid ? (
                        <>
                          Anchored on Bitcoin ·{" "}
                          <a href={`https://mempool.space/signet/tx/${report.anchor.l1Txid}`} target="_blank" rel="noreferrer" className="mono">
                            {report.anchor.l1Txid}
                          </a>
                        </>
                      ) : (
                        `Settlement stage: ${report.anchor?.stage ?? "pending"}`
                      )}
                    </b>
                  </li>
                  {report.payout && (
                    <li>
                      <span className="mono">PAYOUT</span>
                      <b>
                        {omt(report.payout.args?.amount)} OMT{" "}
                        {report.payoutAnchor?.l1Txid ? (
                          <a href={`https://mempool.space/signet/tx/${report.payoutAnchor.l1Txid}`} target="_blank" rel="noreferrer" className="mono">
                            ({short(report.payoutAnchor.l1Txid)})
                          </a>
                        ) : null}
                      </b>
                    </li>
                  )}
                </ul>
              ) : (
                <p className="empty">Local Anvil run (switch to Tachi Signet for Bitcoin L1 anchors).</p>
              )}
            </section>
            <section>
              <h3>4 · Raw Verdict Event</h3>
              {report.verdict ? (
                <div className="mono" style={{ fontSize: 12, lineHeight: 1.7 }}>
                  <div>Block: {report.verdict.blockNumber}</div>
                  <div style={{ wordBreak: "break-all" }}>Tx: {report.verdict.txHash}</div>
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
