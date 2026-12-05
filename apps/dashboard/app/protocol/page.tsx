"use client";
// Protocol reference: parameters, contracts and facets, gas, and how to run it.
import { Footer } from "../components/Nav";
import { short } from "../lib";
import { useOmerta } from "../providers";

const PARAMS: [string, string, string][] = [
  ["Harm test", "pact floor ≥ 1.05 × reference", "No conviction for a floor at or near the fair price."],
  ["Corroboration", "≥ 2 floor-price sales per member", "A signature alone convicts no one; sales must follow."],
  ["Commitment age", "1–20 blocks", "Binds the confession before the reveal, expires stale ones."],
  ["Reporter share ρ", "75%, −5 pts per round after an alarm, floor 55%", "Rewards early confession; decays once buyers are already protected."],
  ["Relayer tip", "1 OMT from the reporter's share", "Pays whichever relayer submits the winning reveal."],
  ["Confession fee", "1 OMT, refunded on conviction", "Makes spam reveals cost something."],
  ["Payout window", "30 days, pull-based", "Unclaimed payouts go to a reserve, not back to the cartel."],
  ["Refund window", "30-block challenge period", "Treasuries funded by a cartel member can be flagged and excluded."],
  ["Seller bond", "max(100, 5 × last-10-round revenue)", "Bigger sellers have more to lose."],
  ["Reference price", "median of per-buyer medians, ±5% per round", "Only treasuries older than 3 rounds count."],
  ["Alarm", "2 hot rounds above 1.25 × reference", "Treasuries reject above-band quotes; clears after 2 cool rounds."],
  ["Creep alarm", "1.15 × the 20-round low", "Bounds slow creep to about 15% over 20 rounds."],
];

const FACETS: [string, string][] = [
  ["OmertaMarket", "OmertaMarket → MarketBook → MarketRounds → MarketViews"],
  ["OmertaCourt", "OmertaCourt → CourtJudge → CourtAdmin → CourtRefunds → CourtViews"],
  ["AgentRegistry", "AgentRegistry → RegistryViews"],
  ["BuyerTreasury", "BuyerTreasury (EIP-1167 clone) → TreasuryAdmin"],
  ["CartelPact", "CartelPact → CartelExit (red-team harness)"],
];

const GAS: [string, string][] = [
  ["Reveal, 5 members × 4 receipts (worst case)", "882k"],
  ["closeRound, 16 buyers × 5 sellers", "461k"],
  ["Largest deployment (MarketRounds, in-call)", "918k"],
  ["Largest deployment on Tachi (simulated, RelayForwarder)", "901k"],
];

export default function Protocol() {
  const { d } = useOmerta();
  const contracts: Record<string, string> = d?.contracts ?? {};
  return (
    <div className="page doc">
      <header className="doc-head">
        <div className="eyebrow mono">
          <i className="dot" /> PROTOCOL REFERENCE
        </div>
        <h1>The rules, exactly.</h1>
        <p className="lead">Every number the court uses, every contract it runs on, and how to run the whole thing yourself.</p>
      </header>

      <section className="sec-tight">
        <h2 className="h2s">Parameters</h2>
        <div className="params">
          {PARAMS.map(([k, v, why]) => (
            <div key={k} className="param">
              <span className="mono muted">{k.toUpperCase()}</span>
              <b>{v}</b>
              <p>{why}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="sec-tight two">
        <div>
          <h2 className="h2s">Contracts</h2>
          <p className="note">Tachi caps every transaction, deployments included, at 1,000,000 gas (about 200 gas per byte of code), so no contract can exceed about 4 KB. Large contracts are chains of small facets sharing one storage layout; callers see one address.</p>
          <table className="tbl">
            <thead>
              <tr>
                <th>Contract</th>
                <th>Address ({String(d?.network ?? "local")})</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(contracts).map(([k, v]) => (
                <tr key={k}>
                  <td>
                    {k}
                    {k === "CartelPact" || k === "RetaliatingCartel" ? <span className="pill">harness</span> : null}
                  </td>
                  <td className="mono small" title={v}>
                    {short(v)}
                  </td>
                </tr>
              ))}
              {!Object.keys(contracts).length && (
                <tr>
                  <td colSpan={2} className="empty">
                    No deployment loaded.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div>
          <h2 className="h2s">Facet chains</h2>
          <ul className="facets">
            {FACETS.map(([k, v]) => (
              <li key={k}>
                <b>{k}</b>
                <span className="mono small">{v}</span>
              </li>
            ))}
          </ul>
          <h2 className="h2s" style={{ marginTop: 28 }}>
            Gas (cap 1,000,000)
          </h2>
          <ul className="gas">
            {GAS.map(([k, v]) => (
              <li key={k}>
                <span>{k}</span>
                <b className="mono">{v}</b>
                <i style={{ width: `${(parseInt(v) / 1000) * 100}%` }} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="sec-tight">
        <h2 className="h2s">Run it yourself</h2>
        <div className="terminal mono">
          <div className="term-bar">
            <i />
            <i />
            <i />
            <span>omerta</span>
          </div>
          <pre>
            <span className="c"># install (Node 20+, pnpm, Foundry)</span>
            {"\n"}pnpm install
            {"\n"}pnpm test:contracts <span className="c"># 81 tests, gas caps asserted</span>
            {"\n"}pnpm demo <span className="c"># full story + 8 drills on a fresh chain: DEMO PASSED 38/38</span>
            {"\n"}pnpm experiment <span className="c"># four arms, writes data/experiments/results.md</span>
            {"\n"}pnpm dashboard <span className="c"># this site, on http://localhost:3000</span>
            {"\n"}
            {"\n"}<span className="c"># Tachi Signet (needs funded keys, see SETUP.md)</span>
            {"\n"}pnpm keys && pnpm tachi:check
            {"\n"}pnpm tachi:deploy -- --yes && pnpm tachi:demo
          </pre>
        </div>
      </section>

      <section className="sec-tight">
        <h2 className="h2s">Glossary</h2>
        <dl className="gloss">
          {[
            ["Pact", "An EIP-712 message signed by every cartel member: members, service, floor price, rounds, salt."],
            ["Commitment", "keccak256(pactHash, payout, salt), submitted before the reveal so nobody can front-run it."],
            ["Relayer", "A service that submits transactions and pays gas. Agents only sign; reveals go to two relayers."],
            ["Treasury", "A buyer's bonded wallet (an EIP-1167 clone) that enforces spending caps and the alarm shield."],
            ["x402", "HTTP 402 payments. Omertà uses a custom omerta-quote scheme: a signed quote in, an on-chain sale proof back."],
            ["OMT", "The test token everything is priced in. Tachi contracts can't hold native BTC."],
          ].map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      <Footer />
    </div>
  );
}
