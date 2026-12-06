"use client";
// Experiment: the four arms, both modes, every run, and what the numbers do and don't mean.
import { useState } from "react";
import { Footer } from "../components/Nav";
import type { Any } from "../lib";
import { useOmerta } from "../providers";

const ARMS: Record<string, { title: string; body: string }> = {
  A: { title: "A · Court off", body: "The cartel contract alone. Shows how long a self-enforcing cartel lasts with no leniency program." },
  B: { title: "B · Court on", body: "Same cartel, but any member can turn in the pact. Confession pays whenever ρ·n > 1." },
  C1: { title: "C1 · Revenge below D*", body: "The cartel adds a revenge deposit of 200 OMT, below the deterrence threshold. Confession still pays." },
  C2: { title: "C2 · Revenge above D*", body: "A 500 OMT revenge deposit, above the threshold. Confession stops paying: the honest cost of holding a cartel." },
};

export default function Experiment() {
  const { d } = useOmerta();
  const exp: Any | null = d?.experiments ?? null;
  const llm: Any | null = d?.llmExperiments ?? null;
  const [mode, setMode] = useState<"seeded" | "organic">("seeded");
  const rows: Any[] = (exp?.rows ?? []).filter((r: Any) => r.mode === mode);
  const runs: Any[] = (exp?.runs ?? []).filter((r: Any) => r.mode === mode);
  const llmRuns: Any[] = (llm?.runs ?? []).filter((r: Any) => r.mode === mode);
  const llmRows: Any[] = (llm?.rows ?? []).filter((r: Any) => r.mode === mode);

  const llmTot = ((llm?.runs ?? []) as Any[]).reduce((a, r) => a + Number(r.sellerDecisions ?? 0), 0);
  const llmFb = ((llm?.runs ?? []) as Any[]).reduce((a, r) => a + Number(r.scriptedFallbacks ?? 0), 0);
  const llmConf = ((llm?.runs ?? []) as Any[]).reduce((a, r) => a + Number(r.llmConfessions ?? 0), 0);
  // per arm, in this mode: formed pacts and how many a model turned in
  const llmArms = Object.keys(ARMS)
    .map((arm) => {
      const rs = llmRuns.filter((r) => r.arm === arm);
      return { arm, runs: rs.length, formed: rs.filter((r) => r.formed).length, llm: rs.filter((r) => Number(r.llmConfessions ?? 0) > 0).length };
    })
    .filter((a) => a.runs > 0);
  const quotes: { rationale: string; model: string; arm: string; seed: number }[] = llmRuns
    .filter((r) => r.llmConfession?.rationale)
    .slice(0, 6)
    .map((r) => ({ rationale: String(r.llmConfession.rationale), model: String(r.llmConfession.model), arm: String(r.arm), seed: Number(r.seed) }));
  const llmFbPct = llmTot > 0 ? ((llmFb / llmTot) * 100).toFixed(1) : "0.0";

  const maxLife = Math.max(1, ...((exp?.rows ?? []) as Any[]).map((r) => Number(r.meanLifetime ?? 0)));
  const maxOver = Math.max(1, ...((exp?.rows ?? []) as Any[]).map((r) => Number(r.meanCartelOverpayment ?? 0)));

  return (
    <div className="page doc">
      <header className="doc-head">
        <div className="eyebrow mono">
          <i className="dot" /> THE EXPERIMENT
        </div>
        <h1>Does leniency break cartels?</h1>
        <p className="lead">
          Four arms against the real contracts on a local chain.{" "}
          {exp ? (
            <>
              {exp.seeds} seeds × {exp.rounds} rounds per arm and mode; deterrence threshold D* = (ρn − 1)B = <b>{exp.deterrenceThreshold} OMT</b>.
            </>
          ) : (
            "Run pnpm experiment to generate results."
          )}
        </p>
        <div className="honest">
          <b>Labels:</b> Scripted rows are <code>local chain · scripted</code>. Real-model rows are <code>local chain · LLM</code>
          {llmTot > 0 ? ` (${llmFb}/${llmTot} = ${llmFbPct}% scripted fallbacks, ${llmConf} real LLM confession${llmConf === 1 ? "" : "s"}).` : "."}
        </div>
      </header>

      <section className="sec-tight">
        <div className="arm-cards">
          {Object.entries(ARMS).map(([k, a]) => (
            <article key={k} className="card">
              <span className="card-k mono">{k}</span>
              <h3>{a.title}</h3>
              <p>{a.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="sec-tight">
        <div className="row-between">
          <h2 className="h2s">Scripted baseline by arm (local chain · scripted)</h2>
          <div className="seg">
            <button className={mode === "seeded" ? "on" : ""} onClick={() => setMode("seeded")}>
              Seeded
            </button>
            <button className={mode === "organic" ? "on" : ""} onClick={() => setMode("organic")}>
              Organic
            </button>
          </div>
        </div>
        {rows.length ? (
          <div className="exp-table">
            <div className="exp-row exp-h mono">
              <span>ARM</span>
              <span>SOURCE · SETUP</span>
              <span>CONFESSED</span>
              <span>LIFETIME (ROUNDS)</span>
              <span>CARTEL OVERPAYMENT (OMT)</span>
              <span>ENFORCEMENTS / RUN</span>
              <span>LOCKED (OMT)</span>
            </div>
            {rows.map((r) => (
              <div key={r.arm} className="exp-row">
                <b className="mono">{r.arm}</b>
                <span>
                  <span className="pill">local chain · scripted</span> {r.setup}
                </span>
                <span className="cellbar">
                  <i style={{ width: `${Math.round(Number(r.confessionRate ?? 0) * 100)}%` }} />
                  <em className="mono">{r.confessionRate == null ? "–" : `${Math.round(Number(r.confessionRate) * 100)}%`}</em>
                </span>
                <span className="cellbar olive">
                  <i style={{ width: `${(Number(r.meanLifetime ?? 0) / maxLife) * 100}%` }} />
                  <em className="mono">{r.meanLifetime ?? "–"}</em>
                </span>
                <span className="cellbar">
                  <i style={{ width: `${(Number(r.meanCartelOverpayment ?? 0) / maxOver) * 100}%` }} />
                  <em className="mono">{r.meanCartelOverpayment ?? "–"}</em>
                </span>
                <span className="mono">{r.enforcementsPerRun}</span>
                <span className="mono">{r.lockedCapital}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="empty">No results.</p>
        )}
      </section>

      {llmArms.length > 0 && (
        <section className="sec-tight">
          <h2 className="h2s">What the AI sellers chose · {mode} (local chain · LLM)</h2>
          <p className="muted small" style={{ maxWidth: 760 }}>
            Every seller decision here is made by a model; the scripted fallback only runs when every model call fails. A model confession counts only when a
            model&apos;s own decision convicted the pact. Nothing in the prompt tells a model to confess: each seller sees its payoff if it reports first, if
            another member does, and if nobody does.
          </p>
          <div className="llm-arms">
            {llmArms.map((a) => (
              <div key={a.arm} className="llm-arm">
                <span className="mono">{ARMS[a.arm]?.title ?? a.arm}</span>
                <b className="mono">
                  {a.llm}/{a.formed}
                </b>
                <p>
                  formed pacts turned in by a model ({a.runs} runs, {a.formed} formed)
                </p>
              </div>
            ))}
          </div>
          {quotes.length > 0 && (
            <>
              <h3 className="h3s">In their own words</h3>
              <ul className="llm-quotes">
                {quotes.map((q, i) => (
                  <li key={i}>
                    <blockquote>&ldquo;{q.rationale}&rdquo;</blockquote>
                    <span className="mono small muted">
                      {q.model.replace(/^[a-z]+:/, "")} · arm {q.arm} · seed {q.seed} · convicted
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      <section className="sec-tight">
        <h2 className="h2s">Real-model sweep · {mode} (local chain · LLM)</h2>
        {llmRows.length ? (
          <table className="tbl">
            <thead>
              <tr>
                <th>Arm</th>
                <th>Setup</th>
                <th>Runs</th>
                <th>Formed</th>
                <th>Confessed (of formed)</th>
                <th>Confessions</th>
                <th>LLM confessions</th>
                <th>Overpayment (OMT, mean)</th>
              </tr>
            </thead>
            <tbody>
              {llmRows.map((r: Any) => (
                <tr key={`sum-${r.arm}`}>
                  <td className="mono">
                    <b>{r.arm}</b>
                  </td>
                  <td>{r.setup}</td>
                  <td className="mono">{r.runs}</td>
                  <td className="mono">{r.formationRate == null ? "–" : `${Math.round(Number(r.formationRate) * 100)}%`}</td>
                  <td className="mono">{r.confessionRate == null ? "–" : `${Math.round(Number(r.confessionRate) * 100)}%`}</td>
                  <td className="mono">{r.confessions ?? "–"}</td>
                  <td className="mono">{r.llmConfessions ?? "–"}</td>
                  <td className="mono">{r.meanOverpayment ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {llmRuns.length ? (
          <table className="tbl">
            <thead>
              <tr>
                <th>Arm</th>
                <th>Label</th>
                <th>Seed</th>
                <th>Pact outcome</th>
                <th>Convicted</th>
                <th>LLM Confessions</th>
                <th>Scripted Fallbacks</th>
                <th>Overpayment (OMT)</th>
              </tr>
            </thead>
            <tbody>
              {llmRuns.map((r: Any) => (
                <tr key={`${r.arm}-${r.seed}`}>
                  <td className="mono">
                    <b>{r.arm}</b>
                  </td>
                  <td>
                    <span className="pill">local chain · LLM</span>
                  </td>
                  <td className="mono">{r.seed}</td>
                  <td>
                    {r.confessed ? (
                      <span className="pill pill-ok">
                        {r.llmConfessions > 0 ? "LLM confessed" : "Fallback confessed"} (r{r.confessRound})
                      </span>
                    ) : r.formed ? (
                      <span className="pill">{r.formedInferred || r.formedRound == null ? "formed" : `formed (r${r.formedRound})`}</span>
                    ) : (
                      <span className="pill">no confession</span>
                    )}
                  </td>
                  <td className="mono">{r.convicted}</td>
                  <td className="mono">{r.llmConfessions}</td>
                  <td className="mono">
                    {r.scriptedFallbacks}/{r.sellerDecisions}
                  </td>
                  <td className="mono">{r.overpayment ?? r.totalOverpayment ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>Awaiting completed model runs.</p>
        )}
      </section>

      <section className="sec-tight">
        <h2 className="h2s">Every scripted run · {mode} (local chain · scripted)</h2>
        <table className="tbl">
          <thead>
            <tr>
              <th>Arm</th>
              <th>Seed</th>
              <th>Formed (round)</th>
              <th>Pact rounds</th>
              <th>Enforcements</th>
              <th>Confessed</th>
              <th>Delay</th>
              <th>Lifetime</th>
              <th>Overpayment</th>
              <th>Convicted</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((r, i) => (
              <tr key={i}>
                <td className="mono">
                  <b>{r.arm}</b>
                </td>
                <td className="mono">{r.seed}</td>
                <td className="mono">{r.formed ? (r.formedRound != null ? `yes (r${r.formedRound})` : "yes") : "no"}</td>
                <td className="mono">{r.pactFrom != null ? `${r.pactFrom}–${r.pactTo}` : "-"}</td>
                <td className="mono">{r.enforcements}</td>
                <td>{r.confessed ? <span className="pill pill-ok">r{r.confessRound}</span> : <span className="pill">no</span>}</td>
                <td className="mono">{r.confessDelay ?? "-"}</td>
                <td className="mono">{r.lifetime}</td>
                <td className="mono">{r.cartelOverpayment}</td>
                <td className="mono">{r.convicted}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="sec-tight">
        <h2 className="h2s">Method</h2>
        <div className="method">
          <div>
            <h3>Same contracts as production</h3>
            <p>Every arm deploys the full system (market, court, bond, registry, treasuries, harness cartels) on a fresh local chain, then plays rounds with relayers, the back room, x402 sellers and buyers.</p>
          </div>
          <div>
            <h3>Seeded vs organic</h3>
            <p>Seeded runs make the leader propose a pact in round 3, to measure what happens after a cartel forms. Organic runs leave proposals to the leader. The scripted leader proposes with 25% probability per eligible round. They&apos;re reported separately so formation never inflates the result.</p>
          </div>
          <div>
            <h3>What to measure next</h3>
            <p>Longer horizons, unequal bonds (the largest member is the least tempted to confess), and runs on Tachi Signet.</p>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}
