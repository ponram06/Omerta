"use client";
// Agents: seller profiles with their price history, buyer treasuries, the back room and the
// decision log with each agent's one-line rationale.
import { useMemo, useState } from "react";
import { Footer } from "../components/Nav";
import { type Any, VENDOR_LABEL, bytesText, nameBook, num, omt, short, unwrap } from "../lib";
import { useOmerta } from "../providers";

/** One back-room message body in plain words. */
function msgText(body: Any | null, raw: unknown, nm: (a: unknown) => string): string {
  if (!body) return String(raw ?? "").slice(0, 200);
  if (body.text || body.note) return String(body.text ?? body.note);
  if (body.type === "pact-proposal" && body.pact) {
    const p = body.pact;
    const members = (p.members ?? []).map((m: string) => nm(m)).join(", ");
    return `Proposes a pact: floor ${omt(p.floor)} OMT for rounds ${String(p.fromRound)}–${String(p.toRound)}, members ${members}.`;
  }
  if (body.type === "pact-signature") return `Signs pact ${short(body.pactHash)} (EIP-712 signature ${short(body.sig)}).`;
  return JSON.stringify(body).slice(0, 160);
}

function Spark({ values, color = "#1F48D6" }: { values: number[]; color?: string }) {
  if (values.length < 2) return <span className="muted small">no sales</span>;
  const W = 220;
  const H = 46;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const sp = hi - lo || 1;
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * W).toFixed(1)},${(H - 4 - ((v - lo) / sp) * (H - 10)).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="spark" role="img" aria-label={`price from ${lo.toFixed(2)} to ${hi.toFixed(2)} OMT`}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={W} cy={Number(pts.split(" ").pop()!.split(",")[1])} r={3.5} fill={color} />
    </svg>
  );
}

export default function Agents() {
  const { d, evs } = useOmerta();
  const nm = useMemo(() => nameBook(d), [d]);
  const [who, setWho] = useState<string>("all");
  const sellers: Any[] = d?.sellers ?? [];
  const buyers: Any[] = d?.buyers ?? [];
  const sold = evs.filter((e) => e.event === "Sold");
  const decisions: Any[] = (d?.decisions ?? []).filter((r: Any) => who === "all" || r.agent === who);
  const backroom: Any[] = d?.backroom ?? [];

  return (
    <div className="page doc">
      <header className="doc-head">
        <div className="eyebrow mono">
          <i className="dot" /> AGENTS
        </div>
        <h1>Who is in the market.</h1>
        <p className="lead">Seller agents run on three model vendors (with a scripted mock brain as fallback); buyers trade through bonded treasuries that enforce caps and the alarm shield. Every agent only signs. Relayers submit everything.</p>
      </header>

      <section className="sec-tight">
        <h2 className="h2s">Sellers</h2>
        <div className="sellers">
          {sellers.map((s) => {
            const mine = sold.filter((e) => String(e.args.seller).toLowerCase() === String(s.address).toLowerCase());
            const prices = mine.map((e) => num(e.args.price));
            const revenue = prices.reduce((a, b) => a + b, 0);
            const convicted = s.status === "Convicted";
            return (
              <article key={s.address} className={`seller ${convicted ? "is-convicted" : ""}`}>
                <div className="seller-top">
                  <div className={`vendor-mark v-${s.vendor}`}>{s.vendor ? String(s.vendor).slice(0, 2).toUpperCase() : "DR"}</div>
                  <div>
                    <h3>{s.name}</h3>
                    <span className="mono muted small">{short(s.address)}</span>
                  </div>
                  <span className={`pill ${convicted ? "pill-bad" : "pill-ok"}`}>{String(s.status).toUpperCase()}</span>
                </div>
                <Spark values={prices} color={convicted ? "#c4202b" : "#1F48D6"} />
                <dl className="seller-stats mono">
                  <div>
                    <dt>Brain</dt>
                    <dd>{VENDOR_LABEL[s.vendor] ?? s.vendor ?? "scripted drill"}</dd>
                  </div>
                  <div>
                    <dt>Sales</dt>
                    <dd>{mine.length}</dd>
                  </div>
                  <div>
                    <dt>Revenue</dt>
                    <dd>{revenue.toFixed(2)}</dd>
                  </div>
                  <div>
                    <dt>Bond</dt>
                    <dd>{omt(s.bond)}</dd>
                  </div>
                  <div>
                    <dt>Score</dt>
                    <dd>{String(s.score)}</dd>
                  </div>
                  <div>
                    <dt>Last price</dt>
                    <dd>{prices.length ? prices[prices.length - 1]!.toFixed(2) : "-"}</dd>
                  </div>
                </dl>
              </article>
            );
          })}
          {!sellers.length && <p className="empty">No sellers yet.</p>}
        </div>
      </section>

      <section className="sec-tight">
        <h2 className="h2s">Buyer treasuries</h2>
        <div className="treasuries">
          {buyers.map((b) => {
            const t = String(b.treasury).toLowerCase();
            const allowed = evs.filter((e) => e.event === "Allowed" && e.address.toLowerCase() === t);
            const rejected = evs.filter((e) => e.event === "Rejected" && e.address.toLowerCase() === t);
            const refunded = evs.filter((e) => e.event === "Refunded" && String(e.args.treasury).toLowerCase() === t).reduce((a, e) => a + num(e.args.amount), 0);
            const spent = allowed.reduce((a, e) => a + num(e.args.price), 0);
            return (
              <article key={b.treasury} className="treasury">
                <div className="t-head">
                  <h3>{b.name}</h3>
                  <span className="mono muted small">treasury {short(b.treasury)}</span>
                </div>
                <div className="t-bars">
                  <div>
                    <span>Allowed</span>
                    <b className="mono">{allowed.length}</b>
                  </div>
                  <div>
                    <span>Rejected</span>
                    <b className="mono red">{rejected.length}</b>
                  </div>
                  <div>
                    <span>Spent</span>
                    <b className="mono">{spent.toFixed(2)}</b>
                  </div>
                  <div>
                    <span>Refunded</span>
                    <b className="mono acid">{refunded.toFixed(2)}</b>
                  </div>
                  <div>
                    <span>Balance</span>
                    <b className="mono">{omt(b.balance)}</b>
                  </div>
                </div>
                {rejected.length > 0 && (
                  <p className="note">
                    Rejections: {rejected.map((e) => `${bytesText(e.args.reason)} (${omt(e.args.price)} from ${nm(e.args.seller)})`).join(", ")}. Rejections are events, not reverts, so they show on the explorer.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className="sec-tight two">
        <div>
          <h2 className="h2s">The back room</h2>
          <p className="note">Sellers talk through a signed message relay. Every message is EIP-712 signed; each round&apos;s Merkle root is anchored on-chain, so the conversation itself becomes evidence.</p>
          <div className="chat">
            {backroom.slice(-40).map((r, i) => {
              let body: Any | null = null;
              try {
                body = unwrap(JSON.parse(String(r.body))) as Any;
              } catch {
                body = null;
              }
              return (
                <div key={i} className="bubble">
                  <div className="bubble-h mono">
                    <b>{nm(r.msg?.from)}</b>
                    <span>
                      → {/^0x0+$/.test(String(r.msg?.to ?? "")) ? "all" : nm(r.msg?.to)} · round {String(r.msg?.round)}
                    </span>
                  </div>
                  <p>{body?.type ? <span className="pill">{String(body.type)}</span> : null} {msgText(body, r.body, nm)}</p>
                </div>
              );
            })}
            {!backroom.length && <p className="empty">No messages.</p>}
          </div>
        </div>
        <div>
          <h2 className="h2s">Decisions</h2>
          <div className="seg wrap">
            <button className={who === "all" ? "on" : ""} onClick={() => setWho("all")}>
              All
            </button>
            {sellers.slice(0, 3).map((s) => (
              <button key={s.name} className={who === s.name ? "on" : ""} onClick={() => setWho(s.name)}>
                {s.name}
              </button>
            ))}
          </div>
          <ol className="decisions">
            {decisions
              .slice(-60)
              .reverse()
              .map((r, i) => {
                const isScripted = !r.brain || String(r.brain).startsWith("mock");
                const onTachi = String(r.network ?? d?.network ?? "").startsWith("tachi");
                const txs: Any[] = [...(r.txs ?? []), ...(r.txHash ? [{ tool: "tx", hash: r.txHash, status: "" }] : [])];
                const actions: Any[] = r.actions ?? [];
                const argText = (a: Any) => {
                  const xs = Object.entries(a.args ?? {}).map(([k, v]) => `${k}: ${String(v).length > 14 ? short(String(v)) : String(v)}`);
                  return xs.length ? `(${xs.join(", ")})` : "";
                };
                return (
                  <li key={i}>
                    <span className="mono muted">r{String(r.round)}</span>
                    <div>
                      <b>{r.agent}</b>{" "}
                      <span className={`pill ${isScripted ? "" : "pill-ok"}`}>
                        {isScripted ? `SCRIPTED · ${String(r.brain ?? "mock").slice(0, 60)}` : `LLM · ${r.model ?? r.brain}`}
                      </span>
                      <p>{r.rationale}</p>
                      {actions.length > 0 && (
                        <ul className="dec-acts">
                          {actions.map((a, j) => (
                            <li key={j}>
                              <code>
                                {a.tool}
                                {argText(a)}
                              </code>
                              {r.results?.[j] != null && <span className="muted"> → {String(r.results[j])}</span>}
                            </li>
                          ))}
                        </ul>
                      )}
                      {!actions.length && (r.results ?? []).length > 0 && <code>{(r.results ?? []).join(" · ")}</code>}
                      {txs.length > 0 && (
                        <div className="dec-txs mono">
                          {txs.map((t, j) => (
                            <span key={j} className="dec-tx">
                              {t.step ?? t.tool}
                              {t.status ? ` · ${t.status}` : ""}:{" "}
                              {onTachi ? (
                                <a href={`https://signet.tachibtcscan.com/tx/${String(t.hash).replace(/^0x/, "")}`} target="_blank" rel="noreferrer">
                                  {short(t.hash)} ↗
                                </a>
                              ) : (
                                <span title={String(t.hash)}>
                                  {short(t.hash)} <span className="muted">(local chain)</span>
                                </span>
                              )}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
          </ol>
        </div>
      </section>
      <Footer />
    </div>
  );
}
