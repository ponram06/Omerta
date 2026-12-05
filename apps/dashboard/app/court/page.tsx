"use client";
// Court docket: every pact the court has seen, its members, the verdict, the payout and refunds.
import Link from "next/link";
import { useMemo } from "react";
import { Footer } from "../components/Nav";
import { type Ev, nameBook, num, omt, short } from "../lib";
import { useOmerta } from "../providers";

type Case = {
  pactHash: string;
  members: string[];
  joinedAt: number;
  retaliating: boolean;
  enforced: Ev[];
  convicted: Ev[];
  verdict?: Ev;
  payout?: Ev;
  paid?: Ev;
  refunds: Ev[];
  claims: Ev[];
  retaliation?: Ev;
  repudiated: Ev[];
};

function cases(evs: Ev[]): Case[] {
  const by = new Map<string, Case>();
  const get = (h: string) => {
    let c = by.get(h);
    if (!c) {
      c = { pactHash: h, members: [], joinedAt: Infinity, retaliating: false, enforced: [], convicted: [], refunds: [], claims: [], repudiated: [] };
      by.set(h, c);
    }
    return c;
  };
  let lastVerdict: Case | undefined;
  for (const e of evs) {
    const h = e.args?.pactHash as string | undefined;
    if (e.event === "PactJoined" && h) {
      const c = get(h);
      if (e.contract === "RetaliatingCartel") c.retaliating = true;
      else if (!c.members.includes(String(e.args.member))) c.members.push(String(e.args.member));
      c.joinedAt = Math.min(c.joinedAt, e.blockNumber);
    }
    if (e.event === "PactEnforced" && h) get(h).enforced.push(e);
    if (e.event === "Convicted" && h) get(h).convicted.push(e);
    if (e.event === "PactConvicted" && h) {
      get(h).verdict = e;
      lastVerdict = get(h);
    }
    if (e.event === "PayoutCredited" && lastVerdict && !lastVerdict.payout) lastVerdict.payout = e;
    if (e.event === "PayoutPaid" && lastVerdict && !lastVerdict.paid) lastVerdict.paid = e;
    if (e.event === "Refunded" && h) get(h).refunds.push(e);
    if (e.event === "RefundClaimed" && h) get(h).claims.push(e);
    if (e.event === "RetaliationFired" && h) get(h).retaliation = e;
    if (e.event === "Repudiated" && h) get(h).repudiated.push(e);
  }
  return [...by.values()].sort((a, b) => b.joinedAt - a.joinedAt);
}

export default function Court() {
  const { d, evs } = useOmerta();
  const nm = useMemo(() => nameBook(d), [d]);
  const docket = useMemo(() => cases(evs), [evs]);
  function anchor(e: Ev) {
    if (d?.network !== "tachi") return null;
    const status = d?.anchors?.[e.txHash];
    return status?.l1Txid ? (
      <small className="settlement">Anchored on Bitcoin · <a href={`https://mempool.space/signet/tx/${status.l1Txid}`}>{status.l1Txid}</a></small>
    ) : <small className="settlement">Bitcoin settlement · {status?.stage ?? "unknown"}</small>;
  }
  const commits = evs.filter((e) => e.event === "Committed");
  const rejected = evs.filter((e) => e.event === "RevealRejected");
  const receipt = d?.demo?.receipt;

  return (
    <div className="page doc">
      <header className="doc-head">
        <div className="eyebrow mono">
          <i className="dot" /> COURT DOCKET
        </div>
        <h1>Every pact the court has judged.</h1>
        <p className="lead">A signed pact plus on-chain sale receipts is evidence. Each case below is reconstructed from chain events alone: nothing here names the reporter, because nothing on-chain does.</p>
        <div className="doc-stats">
          <div>
            <b className="mono">{docket.length}</b>
            <span>pacts on record</span>
          </div>
          <div>
            <b className="mono">{docket.filter((c) => c.verdict).length}</b>
            <span>convicted</span>
          </div>
          <div>
            <b className="mono">{commits.length}</b>
            <span>commitments</span>
          </div>
          <div>
            <b className="mono">{rejected.length}</b>
            <span>reveals rejected</span>
          </div>
        </div>
      </header>

      {docket.length === 0 && <p className="empty pad">No pacts yet. Run pnpm demo.</p>}

      {docket.map((c, k) => {
        const slashed = c.verdict ? num(c.verdict.args.totalSlashed) : 0;
        const pool = c.verdict ? num(c.verdict.args.refundPool) : 0;
        return (
          <article key={c.pactHash} className="case">
            <div className="case-head">
              <div>
                <span className="mono muted">CASE {String(docket.length - k).padStart(3, "0")}</span>
                <h2 className="mono">{short(c.pactHash)}</h2>
                <Link href={`/verify?pact=${c.pactHash}`} className="mono" style={{ fontSize: 12 }}>
                  Verify signatures, harm test &amp; receipts →
                </Link>
              </div>
              <span className={`verdict-chip ${c.verdict ? "guilty" : "open"}`}>{c.verdict ? "CONVICTED" : "NO VERDICT"}</span>
            </div>

            <div className="case-grid">
              <section>
                <h3>The cartel</h3>
                <ul className="members">
                  {c.members.map((m) => {
                    const conv = c.convicted.find((e) => String(e.args.member).toLowerCase() === m.toLowerCase());
                    return (
                      <li key={m}>
                        <span>
                          <b>{nm(m)}</b>
                          <small className="mono">{short(m)}</small>
                        </span>
                        <span className={`pill ${conv ? "pill-bad" : ""}`}>{conv ? `CONVICTED · −${omt(conv.args.slashed)}` : "NOT CONVICTED"}</span>
                      </li>
                    );
                  })}
                </ul>
                <p className="note">
                  Joined at block {Number.isFinite(c.joinedAt) ? c.joinedAt : "-"} · harness contracts: CartelPact{c.retaliating ? " + RetaliatingCartel (revenge clause)" : ""}. Every convicted member received the same event, slash and registry status.
                </p>
              </section>

              <section>
                <h3>Proceedings</h3>
                <ol className="proc">
                  {c.enforced.map((e) => (
                    <li key={e.txHash + e.logIndex}>
                      <span className="mono">#{e.blockNumber}</span>
                      <span>
                        The cartel punished <b>{nm(e.args.undercutter)}</b> for selling at {omt(e.args.price)}: deposit of {omt(e.args.taken)} OMT taken.
                      </span>
                    </li>
                  ))}
                  {c.repudiated.map((e) => (
                    <li key={e.txHash + e.logIndex}>
                      <span className="mono">#{e.blockNumber}</span>
                      <span>A member repudiated the pact.</span>
                    </li>
                  ))}
                  {c.verdict && (
                    <li className="hi">
                      <span className="mono">#{c.verdict.blockNumber}</span>
                      <span>
                        A reveal through the relayers was settled. <b>{String(c.verdict.args.members)} members convicted</b>; {slashed.toFixed(0)} OMT slashed; refund pool {pool.toFixed(2)} OMT. {anchor(c.verdict)}
                      </span>
                    </li>
                  )}
                  {c.payout && (
                    <li>
                      <span className="mono">#{c.payout.blockNumber}</span>
                      <span>
                        Reporter share of {omt(c.payout.args.amount)} OMT credited to a fresh address <span className="mono">{short(c.payout.args.payout)}</span>
                        {c.payout.args.deadline ? `, claimable until ${new Date(Number(c.payout.args.deadline) * 1000).toLocaleDateString()}` : ""}. {anchor(c.payout)}
                      </span>
                    </li>
                  )}
                  {c.paid && (
                    <li>
                      <span className="mono">#{c.paid.blockNumber}</span>
                      <span>Payout pulled through a relayer. The address has no link to any member. {anchor(c.paid)}</span>
                    </li>
                  )}
                  {c.retaliation && (
                    <li>
                      <span className="mono">#{c.retaliation.blockNumber}</span>
                      <span>The revenge clause fired and burned every member&apos;s deposit equally: it punished no one in particular.</span>
                    </li>
                  )}
                  {c.claims.map((e) => (
                    <li key={e.txHash + e.logIndex}>
                      <span className="mono">#{e.blockNumber}</span>
                      <span>
                        {nm(e.args.treasury)} claimed a refund of {omt(e.args.overcharge)} OMT in the challenge window.
                      </span>
                    </li>
                  ))}
                  {c.refunds.map((e) => (
                    <li key={e.txHash + e.logIndex}>
                      <span className="mono">#{e.blockNumber}</span>
                      <span>
                        {nm(e.args.treasury)} was refunded <b>{omt(e.args.amount)} OMT</b>. {anchor(e)}
                      </span>
                    </li>
                  ))}
                  {!c.enforced.length && !c.verdict && <li>No proceedings yet.</li>}
                </ol>
              </section>
            </div>
          </article>
        );
      })}

      {receipt && (
        <section className="receipt">
          <div className="receipt-paper">
            <div className="receipt-top mono">
              <span>ONE RECEIPT</span>
              <span>SALE #{receipt.saleId}</span>
            </div>
            <dl className="mono">
              <div>
                <dt>Buyer</dt>
                <dd>{receipt.buyer}</dd>
              </div>
              <div>
                <dt>Seller</dt>
                <dd>{receipt.seller}</dd>
              </div>
              <div>
                <dt>Round</dt>
                <dd>{receipt.round}</dd>
              </div>
              <div>
                <dt>Paid</dt>
                <dd>{omt(receipt.paid)} OMT</dd>
              </div>
              <div>
                <dt>Reference</dt>
                <dd>{omt(receipt.reference)} OMT</dd>
              </div>
              <div className="big">
                <dt>Refunded</dt>
                <dd>{omt(receipt.refunded)} OMT</dd>
              </div>
            </dl>
            <p>This buyer&apos;s treasury was refunded exactly this receipt&apos;s overcharge, from the cartel&apos;s slashed bonds.</p>
          </div>
          <div className="receipt-copy">
            <h2>From purchase to refund.</h2>
            <p className="lead">Refunds follow receipts, not claims. A treasury registers its overcharge inside a 30-block challenge window; anyone can flag a treasury funded by a cartel member (a 3-hop first-funder trace); after the window, each claim is paid pro rata from the pool.</p>
            <Link href="/dashboard" className="btn btn-primary">
              Replay it in the console
            </Link>
          </div>
        </section>
      )}
      <Footer />
    </div>
  );
}
