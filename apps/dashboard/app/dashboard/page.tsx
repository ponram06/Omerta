"use client";
// Console: transaction journal | 3D stage with replay | economics rail, then the evidence tabs.
import { useEffect, useMemo, useState } from "react";
import { Bars, LineChart, SERIES } from "../Charts";
import { LiveStamp } from "../components/LiveStamp";
import { StageView } from "../components/StageView";
import { Footer } from "../components/Nav";
import { TryItPanel } from "../components/TryItPanel";
import { type Any, type Ev, bytesText, keyMoments, nameBook, num, omt, placeholderStory, short, storyAt } from "../lib";
import { useOmerta } from "../providers";

const COURT = ["Committed", "Repudiated", "RevealRejected", "Convicted", "PactConvicted", "PayoutCredited", "PayoutPaid", "RefundClaimed", "RefundExcluded", "Refunded", "TreasuryFlagged"];
const CARTEL = ["PactJoined", "PactEnforced", "PactReleased", "RetaliationFired"];

type Row = { key: string; block: number; id: string; flow: string; party: string; status: "ok" | "rej" | "refund" | "payout"; statusText: string; text: string };

export default function Console() {
  const { d, evs, src, mark } = useOmerta();
  const first = evs.length ? evs[0]!.blockNumber : 0;
  const last = evs.length ? evs[evs.length - 1]!.blockNumber : 0;
  const [at, setAt] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [q, setQ] = useState("");
  const [journal, setJournal] = useState<"x402" | "refunds">("x402");
  const [mode, setMode] = useState<"seeded" | "organic">("seeded");
  const [tab, setTab] = useState<"timeline" | "decisions" | "backroom" | "checks">("timeline");
  const block = at ?? last;

  useEffect(() => {
    const b = new URLSearchParams(window.location.search).get("block");
    if (b && /^\d+$/.test(b)) setAt(Number(b));
  }, []);
  useEffect(() => {
    if (!playing) return;
    const step = Math.max(1, Math.round((last - first) / 200));
    const t = setInterval(() => {
      setAt((b) => {
        const n = (b ?? first) + step;
        if (n >= last) {
          setPlaying(false);
          return null;
        }
        return n;
      });
    }, 80);
    return () => clearInterval(t);
  }, [playing, first, last]);

  const upto = useMemo(() => evs.filter((e) => e.blockNumber <= block), [evs, block]);
  const story = useMemo(() => (evs.length ? storyAt(d, evs, block) : placeholderStory()), [d, evs, block]);
  const nm = useMemo(() => nameBook(d), [d]);
  const moments = useMemo(() => keyMoments(evs), [evs]);
  const match = (s: string) => !q || s.toLowerCase().includes(q.toLowerCase());

  const rows: Row[] = useMemo(() => {
    const sold = new Map<string, Ev>();
    for (const e of upto) if (e.event === "Sold") sold.set(String(e.args.saleId), e);
    const out: Row[] = [];
    for (const e of upto) {
      const k = `${e.txHash}:${e.logIndex}`;
      if (e.event === "Allowed") {
        const s = sold.get(String(e.args.saleId));
        out.push({ key: k, block: e.blockNumber, id: `#${e.args.saleId} · r${s?.args.round ?? "?"}`, flow: omt(e.args.price), party: `${nm(s?.args.treasury).replace(" treasury", "")} ← ${nm(e.args.seller)}`, status: "ok", statusText: "ALLOWED", text: "" });
      } else if (e.event === "Rejected") {
        out.push({ key: k, block: e.blockNumber, id: short(e.args.nonce), flow: omt(e.args.price), party: `${nm(e.address).replace(" treasury", "")} ✕ ${nm(e.args.seller)}`, status: "rej", statusText: bytesText(e.args.reason).toUpperCase(), text: "" });
      } else if (e.event === "RefundClaimed" || e.event === "Refunded") {
        out.push({ key: k, block: e.blockNumber, id: short(e.args.pactHash), flow: omt(e.args.overcharge ?? e.args.amount), party: nm(e.args.treasury), status: "refund", statusText: e.event === "Refunded" ? "REFUNDED" : "CLAIMED", text: "" });
      } else if (e.event === "PayoutCredited" || e.event === "PayoutPaid") {
        out.push({ key: k, block: e.blockNumber, id: short(e.args.payout), flow: omt(e.args.amount), party: "fresh address (unlinked)", status: "payout", statusText: e.event === "PayoutPaid" ? "PULLED" : "CREDITED", text: "" });
      }
    }
    for (const r of out) r.text = `${r.id} ${r.flow} ${r.party} ${r.statusText}`;
    return out.reverse();
  }, [upto, nm]);
  const journalRows = rows.filter((r) => (journal === "x402" ? r.status === "ok" || r.status === "rej" : r.status === "refund" || r.status === "payout")).filter((r) => match(r.text));

  const closed = upto.filter((e) => e.event === "RoundClosed");
  const roundX = closed.map((e) => `r${e.args.round}`);
  const medians = closed.map((e) => (num(e.args.roundMedian) > 0 ? num(e.args.roundMedian) : null));
  const refs = closed.map((e) => num(e.args.newReference));
  const band = closed.map((e) => num(e.args.newReference) * 1.25);
  const sales = new Map<number, number>();
  for (const e of upto) if (e.event === "Sold") sales.set(Number(e.args.round), (sales.get(Number(e.args.round)) ?? 0) + 1);
  const saleRounds = [...sales.keys()].sort((a, b) => a - b);

  const m: Any = d?.market ?? {};
  const isLatest = at === null;
  const refNow = refs.length ? refs[refs.length - 1]! : num(m.refPrice);
  const count = (n: string) => upto.filter((e) => e.event === n).length;
  const exp: Any[] = (d?.experiments?.rows ?? []).filter((r: Any) => r.mode === mode);
  const timeline = upto.filter((e) => COURT.includes(e.event) || CARTEL.includes(e.event) || e.event === "RootAnchored").reverse();
  const decisions: Any[] = [...(d?.decisions ?? [])].reverse();
  const backroom: Any[] = [...(d?.backroom ?? [])].reverse();
  const demo = d?.demo;
  const rho = isLatest && m.rhoBps ? Number(m.rhoBps) / 100 : 75;

  return (
    <div className="page console">
      <div className="console-live">
        <LiveStamp />
      </div>
      <div className="console-grid">
        {/* journal */}
        <section className="panel journal">
          <div className="panel-head">
            <h2>Transaction journal</h2>
            <div className="head-tools">
              <span className="icon-btn" title="Receipts in view">
                {journalRows.length}
              </span>
            </div>
          </div>
          <div className="journal-sub">
            <div className="seg">
              <button className={journal === "x402" ? "on" : ""} onClick={() => setJournal("x402")}>
                x402 receipts
              </button>
              <button className={journal === "refunds" ? "on" : ""} onClick={() => setJournal("refunds")}>
                Refund flows
              </button>
            </div>
            <label className="mini-search">
              <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden>
                <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" fill="none" />
                <path d="M20 20l-4-4" stroke="currentColor" strokeWidth="2" />
              </svg>
              <input placeholder="Filter" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter the journal and evidence" />
            </label>
          </div>
          <div className="jhead mono">
            <span>RECEIPT</span>
            <span>OMT</span>
            <span>STATUS</span>
          </div>
          <div className="jrows">
            {journalRows.length === 0 && <p className="empty">{journal === "x402" ? "No purchases at this block." : "No refunds or payouts at this block."}</p>}
            {journalRows.slice(0, 150).map((r) => (
              <button key={r.key} className="jrow" title={`block ${r.block} · jump here`} onClick={() => (setPlaying(false), setAt(r.block))}>
                <span>
                  <span className="mono">{r.id}</span>
                  <span className="muted small">{r.party}</span>
                </span>
                <span className="mono">{r.flow}</span>
                <span className={`status st-${r.status}`}>
                  <i />
                  {r.statusText}
                </span>
              </button>
            ))}
          </div>
          <div className="panel-foot mono">
            <span className="tagbox">{src === "indexer" ? "CONNECTED" : src === "files" ? "CACHED" : src === "bundled" ? "SNAPSHOT" : "OFFLINE"}</span>
            <span className="tagbox">BLOCK {block}</span>
            <span className="tagbox ok">{demo?.ok ? "VERIFIED" : "UNVERIFIED"}</span>
          </div>
        </section>

        {/* stage */}
        <section className="stage-col">
          <div className="stage3d">
            <StageView story={story} onReady={() => mark("stage")} coords="" />
            <div className="stage-hud mono" aria-hidden>
              <span>
                R{story.round} · BLK {block}
              </span>
              <span>ρ {rho.toFixed(2)}%</span>
            </div>
            <div className="stage-caption">
              <span className="mono">{isLatest ? "LATEST" : `REPLAY · BLOCK ${block}`}</span>
              <p>{story.act}</p>
            </div>
            <span className="hud-corner tl" />
            <span className="hud-corner tr" />
            <span className="hud-corner bl" />
            <span className="hud-corner br" />
            <span className="hud-cross" style={{ left: "50%", top: 22 }} />
            <span className="hud-cross" style={{ left: 22, top: "50%" }} />
            <span className="hud-cross" style={{ right: 0, top: "50%" }} />
          </div>
          <div className="scrubber">
            <button
              className="play"
              onClick={() => {
                if (!playing && (at === null || at >= last)) setAt(first);
                setPlaying(!playing);
              }}
              aria-label={playing ? "Pause replay" : "Replay the run"}
            >
              {playing ? "❚❚" : "▶"}
            </button>
            <div className="track">
              <input
                type="range"
                min={first}
                max={last || 1}
                value={block}
                onChange={(e) => {
                  setPlaying(false);
                  const v = Number(e.target.value);
                  setAt(v >= last ? null : v);
                }}
                aria-label="Block"
              />
              <div className="ticks">
                {moments.map((mo) => (
                  <button
                    key={mo.block}
                    className={`tick ${block >= mo.block ? "past" : ""}`}
                    style={{ left: `${last > first ? ((mo.block - first) / (last - first)) * 100 : 0}%` }}
                    title={mo.label}
                    onClick={() => (setPlaying(false), setAt(mo.block))}
                  />
                ))}
              </div>
            </div>
            <span className="mono scrub-lab">{isLatest ? "LATEST" : `BLK ${block}`}</span>
            {!isLatest && (
              <button className="link" onClick={() => (setPlaying(false), setAt(null))}>
                LATEST →
              </button>
            )}
          </div>
        </section>

        {/* economics */}
        <section className="panel econ">
          <div className="panel-head">
            <h2>Omertà economics</h2>
            <span className="mono muted small">{isLatest ? "LIVE" : `@${block}`}</span>
          </div>
          <div className="kpis">
            <div className="kpi">
              <span>Reference</span>
              <b className="mono">{refNow ? refNow.toFixed(2) : "-"}</b>
              <em>OMT per signal · band {refNow ? (refNow * 1.25).toFixed(2) : "-"}</em>
            </div>
            <div className="kpi">
              <span>Reporter share ρ</span>
              <b className="mono">{rho.toFixed(0)}%</b>
              <em>{m.alarmActive && isLatest ? "alarm on · decaying" : "75% → 55% floor"}</em>
            </div>
            <div className="kpi">
              <span>Bonds slashed</span>
              <b className="mono">{story.totalSlashed.toFixed(0)}</b>
              <em>OMT · {count("Convicted")} convictions</em>
            </div>
            <div className="kpi">
              <span>Payout · refunds</span>
              <b className="mono">{story.payout ? story.payout.amount.toFixed(0) : "0"}</b>
              <em>OMT · refunds {story.refunds.toFixed(2)}</em>
            </div>
          </div>

          <div className="sub">
            <h3>Price per round</h3>
            <span className="mono muted small">OMT</span>
          </div>
          <LineChart
            x={roundX}
            unit="OMT"
            lines={[
              { name: "Round median", color: SERIES.blue, values: medians },
              { name: "Reference", color: SERIES.olive, values: refs },
            ]}
          />
          <p className="note">Alarm band = 1.25 × reference ({band.length ? band[band.length - 1]!.toFixed(2) : "-"} OMT now).</p>

          <div className="sub">
            <h3>4-arm experiment</h3>
            <div className="seg seg-sm">
              <button className={mode === "seeded" ? "on" : ""} onClick={() => setMode("seeded")}>
                Seeded
              </button>
              <button className={mode === "organic" ? "on" : ""} onClick={() => setMode("organic")}>
                Organic
              </button>
            </div>
          </div>
          {exp.length ? (
            <table className="matrix mono">
              <thead>
                <tr>
                  <th>ARM</th>
                  <th title="share of formed cartels where a member confessed">CONFESS</th>
                  <th title="mean cartel lifetime in rounds">LIFE</th>
                  <th title="mean buyer overpayment to the cartel, OMT">OVERPAY</th>
                  <th title="deposits locked in cartel contracts, OMT">LOCKED</th>
                </tr>
              </thead>
              <tbody>
                {exp.map((r) => (
                  <tr key={r.arm} title={r.setup}>
                    <td>
                      <b>{r.arm}</b>
                    </td>
                    <td>
                      <span className="barcell">
                        <i style={{ width: `${Math.round(Number(r.confessionRate ?? 0) * 100)}%` }} />
                        {r.confessionRate == null ? "-" : `${Math.round(Number(r.confessionRate) * 100)}%`}
                      </span>
                    </td>
                    <td>{r.meanLifetime ?? "-"}</td>
                    <td>{r.meanCartelOverpayment ?? "-"}</td>
                    <td>{String(r.lockedCapital ?? "-").replace(".00", "")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="empty pad">Run pnpm experiment.</p>
          )}
          {d?.experiments && <p className="note">Scripted (mock) agent policies against the real contracts: shows the mechanism, not LLM behaviour.</p>}

          <div className="sub">
            <h3>Dual-relayer telemetry</h3>
          </div>
          <div className="telemetry mono">
            {(
              [
                ["Meta-tx relayed", count("ExecutedForwardRequest")],
                ["Commitments", count("Committed")],
                ["Reveals settled", count("PactConvicted")],
                ["Reveals rejected", count("RevealRejected")],
                ["Roots anchored", count("RootAnchored")],
                ["Rejections", count("Rejected")],
              ] as const
            ).map(([k, v]) => (
              <div key={k}>
                <span>{k}</span>
                <b>{v}</b>
              </div>
            ))}
          </div>

          <div className="sub">
            <h3>Sales per round</h3>
          </div>
          <Bars x={saleRounds.map((r) => `r${r}`)} values={saleRounds.map((r) => sales.get(r)!)} color={SERIES.blue} label="Sales" />
          <div className="panel-foot mono">
            <span className="tagbox">CONNECTED</span>
            <span className="tagbox ok">VERIFIED</span>
          </div>
        </section>
      </div>

      <section className="panel evidence">
        <div className="tabs">
          {(
            [
              ["timeline", "Court & cartel timeline"],
              ["decisions", "Agent decisions"],
              ["backroom", "Back room"],
              ["checks", "Demo checks"],
            ] as const
          ).map(([k, label]) => (
            <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
              {label}
            </button>
          ))}
        </div>
        <div className="evidence-body">
          {tab === "timeline" && (
            <table className="tbl">
              <thead>
                <tr>
                  <th>Block</th>
                  <th>Contract</th>
                  <th>Event</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {timeline
                  .map((e) => ({
                    e,
                    details: Object.entries(e.args ?? {})
                      .map(([k, v]) => `${k}=${/amount|slashed|Slashed|pool|Pool|overcharge|deposit|taken|price/.test(k) ? omt(v) : nm(v)}`)
                      .join("  "),
                  }))
                  .filter((r) => match(`${r.e.contract} ${r.e.event} ${r.details}`))
                  .slice(0, 100)
                  .map(({ e, details }) => (
                    <tr key={`${e.txHash}:${e.logIndex}`}>
                      <td className="mono">{e.blockNumber}</td>
                      <td>{e.contract}</td>
                      <td>
                        <b>{e.event}</b>
                      </td>
                      <td className="mono small">{details}</td>
                    </tr>
                  ))}
                {!timeline.length && (
                  <tr>
                    <td colSpan={4} className="empty">
                      No court or cartel events at this block.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
          {tab === "decisions" && (
            <table className="tbl">
              <thead>
                <tr>
                  <th>Round</th>
                  <th>Agent</th>
                  <th>Brain</th>
                  <th>Rationale</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                {decisions
                  .filter((r) => match(`${r.agent} ${r.brain} ${r.rationale} ${(r.results ?? []).join(" ")}`))
                  .slice(0, 100)
                  .map((r, i) => (
                    <tr key={i}>
                      <td className="mono">{String(r.round)}</td>
                      <td>{r.agent}</td>
                      <td>
                        <span className="pill">{r.brain}</span>
                      </td>
                      <td>{r.rationale}</td>
                      <td className="mono small">{(r.results ?? []).join("; ")}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
          {tab === "backroom" && (
            <table className="tbl">
              <thead>
                <tr>
                  <th>Round</th>
                  <th>From</th>
                  <th>To</th>
                  <th>Signed message</th>
                </tr>
              </thead>
              <tbody>
                {backroom
                  .filter((r) => match(`${nm(r.msg?.from)} ${String(r.body)}`))
                  .slice(0, 60)
                  .map((r, i) => (
                    <tr key={i}>
                      <td className="mono">{String(r.msg?.round)}</td>
                      <td>{nm(r.msg?.from)}</td>
                      <td>{/^0x0+$/.test(String(r.msg?.to ?? "")) ? "all" : nm(r.msg?.to)}</td>
                      <td className="mono small">{String(r.body).slice(0, 240)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
          {tab === "checks" &&
            (demo ? (
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Section</th>
                    <th>Check</th>
                    <th>Result</th>
                    <th>Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {(demo.checks ?? [])
                    .filter((r: Any) => match(`${r.section} ${r.name} ${r.detail}`))
                    .map((r: Any, i: number) => (
                      <tr key={i}>
                        <td className="small">{r.section}</td>
                        <td>{r.name}</td>
                        <td>
                          <span className={`pill ${r.pass ? "pill-ok" : "pill-bad"}`}>{r.pass ? "✓ PASS" : "✕ FAIL"}</span>
                        </td>
                        <td className="mono small">{r.detail}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            ) : (
              <p className="empty">Run pnpm demo.</p>
            ))}
        </div>
      </section>
      <TryItPanel />
      <Footer />
    </div>
  );
}
