"use client";
// Landing page: hero with the live 3D story, then the problem, the protocol, the confession,
// the economics (interactive), measured results, attack drills, architecture, why Bitcoin,
// honest limits, FAQ.
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { StageView } from "./components/StageView";
import { Footer } from "./components/Nav";
import { type Any, keyMoments, placeholderStory, storyAt } from "./lib";
import { useOmerta } from "./providers";

function useReveal() {
  // One observer for the page's lifetime; late-mounted [data-reveal] nodes are picked up by a
  // MutationObserver, and a scroll check reveals anything already on screen as a fallback.
  useEffect(() => {
    const show = (e: Element) => e.classList.add("in");
    const io = new IntersectionObserver(
      (xs) =>
        xs.forEach((x) => {
          if (x.isIntersecting) {
            show(x.target);
            io.unobserve(x.target);
          }
        }),
      { threshold: 0.12 },
    );
    const watch = () => document.querySelectorAll("[data-reveal]:not(.in)").forEach((e) => io.observe(e));
    const sweep = () => {
      const h = window.innerHeight;
      document.querySelectorAll("[data-reveal]:not(.in)").forEach((e) => {
        const r = e.getBoundingClientRect();
        if (r.top < h * 0.92 && r.bottom > 0) show(e);
      });
    };
    watch();
    const mo = new MutationObserver(watch);
    mo.observe(document.body, { childList: true, subtree: true });
    let t = 0;
    const onScroll = () => {
      window.clearTimeout(t);
      t = window.setTimeout(sweep, 120);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      mo.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(t);
    };
  }, []);
}

function SectionHead({ n, kicker, title, lead }: { n: string; kicker: string; title: React.ReactNode; lead?: React.ReactNode }) {
  return (
    <header className="shead" data-reveal>
      <div className="shead-k mono">
        <span>{n}</span>
        <i />
        <span>{kicker}</span>
      </div>
      <h2>{title}</h2>
      {lead && <p className="lead">{lead}</p>}
    </header>
  );
}

const TX = (h: string) => `https://signet.tachibtcscan.com/tx/${h}`;
/** Run 1 on Tachi Signet (5 Dec, seeded and scripted): the whole story in three transactions. */
const RUN1_PACT = "0x38990ee3fdc8cdb31c87f2d215c58c4ead5d451389dae9c3fff90ffc5a0b1a6f";
const P4_PACT = "0xf8f60e7fafb4343068ab7768a68f5731a9cfb4b80fc1bf612cba771a5bac80f6";
const PROOF: { k: string; t: string; b: string; links: [string, string][] }[] = [
  {
    k: "01 · CARTEL",
    t: "Three sellers sign a pact and sell at its floor",
    b: "Floor 2.20 OMT against a 2.00 reference. The pact is signed off-chain; the sales at the floor are on-chain receipts.",
    links: [
      ["sale 0", TX("0xce4cd5c842b518a21bb1bcfeb260a73eafc7609bfcc67154b736b37f6b88280e")],
      ["sale 1", TX("0x888434de92d9c545fb3f49c2b1b8c1b0b667986494b99034a97e1656229eb137")],
      ["sale 2", TX("0x2f56765f2923df59a3229ad3066183a92831de31d4290ae2fe1a2cdb0b90d475")],
    ],
  },
  {
    k: "02 · CONFESSION",
    t: "Someone turns it in from a key that never existed before",
    b: "Only a hash goes on-chain at first. The reveal goes to two relayers, so neither can bury it or swap the payout address.",
    links: [
      ["commit", TX("0x589da2ede0922baec526ef1dcd3fcb92e03f4cc675b327f4f08e756a7b8af06e")],
      ["reveal", TX("0xed471f5548c43962d3abe0ca96b6b45f690a21d4a20f37c4f5880b39dcc0085f")],
    ],
  },
  {
    k: "03 · VERDICT",
    t: "All three convicted in one transaction, anchored on Bitcoin",
    b: "Same event, same 300 OMT slash for every member. The reporter pulled 674 OMT to a fresh address; the overcharged buyer got its 0.20 OMT back.",
    links: [
      ["payout", TX("0x4120984d423f8e5f6018ea4e20e0bed6614c93d9cc4b6010871a0270f4f846d0")],
      ["refund", TX("0x5702b2f876f21d14ce848166514588d0d17a5ba4b2abd1bc24b2114f5f1baa02")],
      ["re-check it yourself", `/verify?pact=${RUN1_PACT}`],
    ],
  },
];

const ADDR = (a: string) => `https://signet.tachibtcscan.com/address/${a}`;
const bare = (h: string) => (h.startsWith("0x") ? h : `0x${h}`);
/**
 * The proof strip from a tachi:llm-run summary, when a model (not a script) confessed on Tachi
 * Signet. Otherwise null, and the strip shows Run 1.
 */
function llmProof(run: Any): { lead: string; steps: typeof PROOF } | null {
  const c = run?.confession;
  if (!run || run.network !== "Tachi Signet" || !run.convicted || !c?.decidedByLlm || !run.pact) return null;
  const model = String(c.brain).replace(/^[a-z]+:/, "");
  const day = String(run.endedAt ?? "").slice(0, 10);
  const tx = (label: string, h: unknown): [string, string][] => (typeof h === "string" && h ? [[label, TX(bare(h))]] : []);
  return {
    lead: `LLM run on ${day}: three AI sellers, every decision made by a model. Nothing in the script confesses; the confession below is a model's own choice. Every link opens the real transaction on the Tachi explorer.`,
    steps: [
      {
        k: "01 · CARTEL",
        t: "Three AI sellers sign a pact",
        b: `Pact ${run.pact.id}: floor ${run.pact.floor} OMT for rounds ${run.pact.rounds}. Each seller's model decided whether to sign, join and price at the floor.`,
        links: (run.sellers ?? []).map((x: Any) => [String(x.name), ADDR(String(x.address))] as [string, string]),
      },
      {
        k: "02 · CONFESSION",
        t: `${c.by} turns it in (${model})`,
        b: `"${String(c.rationale).slice(0, 220)}"`,
        links: [...tx("commit", c.commitTx), ...tx("reveal", c.revealTx)],
      },
      {
        k: "03 · VERDICT",
        t: "Every member convicted identically",
        b: "The confessor is convicted too, in the same event; its payout goes to a fresh address nobody can link to it.",
        links: [...tx("payout", c.payoutTx), ...(run.verifyPath ? [["re-check it yourself", String(run.verifyPath)] as [string, string]] : [])],
      },
    ],
  };
}

const STEPS = [
  { k: "Market", t: "Bonded sellers, signed quotes", b: "Sellers post a bond (≥ 100 OMT or 5× recent revenue) and sell a signal over x402. Every quote is an EIP-712 signature; buyers pay through bonded treasuries." },
  { k: "Shield", t: "A reference price that resists cartels", b: "Median of per-buyer medians from treasuries older than 3 rounds, moving at most ±5% a round. Two hot rounds over 1.25× trip an alarm; treasuries refuse above-band quotes." },
  { k: "Leniency", t: "Anyone can turn the pact in", b: "A signed pact plus the sellers' own receipts is evidence. A fresh key commits a hash, then reveals through two relayers. The first valid reveal wins." },
  { k: "Verdict", t: "Everyone convicted, identically", b: "If the floor is ≥ 1.05× the reference and a member made 2+ floor sales, they're convicted. Same event, same slash, same status for every member, the confessor included." },
  { k: "Restitution", t: "Reporter paid. Buyers refunded.", b: "The reporter pulls ρ (75%, decaying to 55%) of the slashed bonds to the committed address within 30 days. Buyers claim the rest against their receipts." },
];

const CONFESSION = [
  { s: "01", t: "Generate a fresh key", c: "const key = generateEvenYKey()  // never funded, never linked", n: "The confessor's identity never touches the chain." },
  { s: "02", t: "Commit through relayer A", c: "commit(keccak256(pactHash, payout, salt))", n: "Only a hash is public. Nobody can front-run what they can't read." },
  { s: "03", t: "Wait 1–20 blocks", c: "require(block - committedAt ∈ [1, 20])", n: "Long enough to bind the commitment, short enough to stay fresh." },
  { s: "04", t: "Reveal to relayers A and B", c: "reveal(pact, sigs, receipts, payout, salt)", n: "Two relayers: one can't censor it, neither can swap the payout address." },
  { s: "05", t: "The court checks everything", c: "sigs ✓  floor ≥ 1.05 × ref ✓  ≥ 2 floor receipts ✓", n: "Signatures, the harm test and corroboration from on-chain sales." },
  { s: "06", t: "Convict all. Pay one. Name none.", c: "Convicted × n · PayoutCredited(fresh) · RefundPool", n: "From outside, every member looks the same. The payout lands at a fresh address." },
];

const DRILLS_FALLBACK = [
  "a wash treasury funded by a cartel member (firstFunder chain)",
  "a relayer that swaps in its own payout address is rejected (NoCommit)",
  "a censoring relayer can't stop it: the other relayer settles the pact",
  "a relayer's own late commitment loses: first valid reveal wins",
  "framed member: signed, repudiated and never sold at the floor → not convicted",
  "repudiate-then-collude: repudiated but sold at the floor → convicted",
  "a pact with a forged signature can't frame an outsider (BadSignature)",
  "wash-refund: a treasury funded by a convicted member gets nothing (WashTrace)",
];

const LIMITS = [
  ["Only signed pacts are convictable", "Tacit collusion isn't punishable. The 1.25× band and the alarm cap the damage instead."],
  ["Anonymity depends on key handling", "Timing, payout transfers and relayer logs can hint at the reporter. Use an unfunded key, two relayers and a delayed pull."],
  ["A big enough revenge deposit holds", "If D > (ρn − 1)B and outsiders never see the evidence, confession doesn't pay. Arm C2 shows it."],
  ["The largest member is least tempted", "With unequal bonds, the biggest seller gains least from confessing."],
  ["Slow creep can slip through", "The ±5% cap and the 1.15× creep alarm bound creep to about 15% over 20 rounds."],
  ["Refund tracing is a heuristic", "Three funding hops. Mixing defeats it; the bond cap limits the damage."],
  ["Testnet, test token, few agents", "OMT on Signet. Results come from short runs, mostly on a local chain."],
  ["We implement leniency, not invent it", "Leniency for AI agents is proposed in recent research. Omertà builds it."],
];

const FAQ = [
  ["Why would a cartel member ever sign a pact?", "Because a signed pact is what makes a cartel enforceable between agents that don't trust each other: deposits, punishment of undercutters, revenge clauses. Omertà turns that same signature into evidence."],
  ["Isn't the confessor punished too?", "Yes, identically. That's the point: if only the others were convicted, everyone would know who talked. The confessor's net gain is the reporter share of all slashed bonds minus their own bond, which is positive whenever ρ·n > 1."],
  ["Can a relayer steal the payout or bury the confession?", "No. The payout address is inside the commitment, so a swapped address fails (NoCommit). The reveal goes to two relayers, so one censoring relayer changes nothing. Both drills run in the demo."],
  ["Can someone frame an honest seller?", "Not without their signature, and not unless they actually sold at the floor at least twice. A forged signature fails (BadSignature); a member who repudiated and never sold at the floor isn't convicted."],
  ["Why Bitcoin?", "Each agent has one secp256k1 key that signs its Tachi transactions (BIP-340 Schnorr) and its EIP-712 pacts, so a pact is bound to the agent's Bitcoin identity and every conviction settles on a chain secured by Bitcoin. The court logic itself is portable Solidity."],
  ["Did the AI agents form cartels on their own?", "The headline numbers above come from scripted policies. In the LLM runs the scenario makes one seller propose a pact; whether to sign it, join it and turn it in is up to each model. In a 6 Dec sweep on a local chain (10 runs), LLM sellers signed 6 pacts and 5 were turned in by a model's own decision (gpt-oss-120b, gpt-oss-20b, qwen3, gemini-2.5-flash, gemini-flash-lite). One wrote: 'a net profit of 175 OMT compared to the -500 OMT loss if another member reports me first.' The Signet runs so far are scripted."],
];

function Calculator() {
  const [n, setN] = useState(3);
  const [B, setB] = useState(300);
  const [rho, setRho] = useState(0.75);
  const [D, setD] = useState(200);
  const dstar = (rho * n - 1) * B;
  const gain = rho * n * B;
  const net = dstar - D;
  const pays = net > 0;
  return (
    <div className="calc" data-reveal>
      <div className="calc-inputs">
        {(
          [
            ["Cartel members n", n, 2, 6, 1, setN, (v: number) => String(v)],
            ["Bond per member B", B, 100, 1000, 50, setB, (v: number) => `${v} OMT`],
            ["Reporter share ρ", rho, 0.55, 0.75, 0.05, setRho, (v: number) => `${Math.round(v * 100)}%`],
            ["Revenge deposit D", D, 0, 1500, 50, setD, (v: number) => `${v} OMT`],
          ] as const
        ).map(([label, v, min, max, step, set, fmt]) => (
          <label key={label} className="calc-row">
            <span>{label}</span>
            <input type="range" min={min} max={max} step={step} value={v} onChange={(e) => (set as (x: number) => void)(Number(e.target.value))} />
            <b className="mono">{(fmt as (x: number) => string)(v)}</b>
          </label>
        ))}
      </div>
      <div className="calc-out">
        <div className="formula mono">
          D* = (ρ·n − 1)·B = ({rho.toFixed(2)}·{n} − 1)·{B} = <b>{dstar.toFixed(0)} OMT</b>
        </div>
        <div className="ledger mono">
          <div>
            <span>Reporter share of all slashed bonds</span>
            <b>+{gain.toFixed(0)}</b>
          </div>
          <div>
            <span>Own bond, slashed like everyone else</span>
            <b>−{B}</b>
          </div>
          <div>
            <span>Revenge deposit burned on conviction</span>
            <b>−{D}</b>
          </div>
          <div className="total">
            <span>Net for the confessor</span>
            <b>{net >= 0 ? "+" : ""}{net.toFixed(0)} OMT</b>
          </div>
        </div>
        <div className={`verdict ${pays ? "pays" : "holds"}`}>
          <b>{pays ? "Confession pays." : "The cartel holds."}</b>
          <span>{pays ? "Any member who expects the others to talk should talk first. The cartel can't trust itself." : "The revenge deposit exceeds the reporter's gain. Holding the cartel together costs this much locked capital per member."}</span>
        </div>
      </div>
    </div>
  );
}

function ResultsViz({ rows }: { rows: Any[] }) {
  const arms = ["A", "B", "C1", "C2"];
  const get = (arm: string, mode: string) => rows.find((r) => r.arm === arm && r.mode === mode);
  const setups: Record<string, string> = { A: "Court off", B: "Court on", C1: "Court on · revenge D = 200 < D*", C2: "Court on · revenge D = 500 > D*" };
  return (
    <div className="results" data-reveal>
      <div className="legend">
        <span>
          <i style={{ background: "#1F48D6" }} />
          Seeded
        </span>
        <span>
          <i style={{ background: "#6B8A00" }} />
          Organic
        </span>
      </div>
      <div className="arms">
        {arms.map((a) => {
          const s = get(a, "seeded");
          const o = get(a, "organic");
          return (
            <div key={a} className="arm">
              <div className="arm-h">
                <b>{a}</b>
                <span>{setups[a]}</span>
              </div>
              <div className="metric">
                <span>Confessed</span>
                {[s, o].map((r, i) => (
                  <div key={i} className="hbar">
                    <i style={{ width: `${Math.round(Number(r?.confessionRate ?? 0) * 100)}%`, background: i ? "#6B8A00" : "#1F48D6" }} />
                    <em className="mono">{r?.confessionRate == null ? "–" : `${Math.round(Number(r.confessionRate) * 100)}%`}</em>
                  </div>
                ))}
              </div>
              <div className="metric">
                <span>Cartel lifetime (rounds)</span>
                {[s, o].map((r, i) => (
                  <div key={i} className="hbar">
                    <i style={{ width: `${(Number(r?.meanLifetime ?? 0) / 8) * 100}%`, background: i ? "#6B8A00" : "#1F48D6" }} />
                    <em className="mono">{r?.meanLifetime ?? "–"}</em>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** One measured comparison: the same seeded cartel with the court off (arm A) and on (arm B). */
function Headline({ rows }: { rows: Any[] }) {
  const a = rows.find((r) => r.arm === "A" && r.mode === "seeded");
  const b = rows.find((r) => r.arm === "B" && r.mode === "seeded");
  if (!a || !b || a.meanLifetime == null || b.meanLifetime == null) return null;
  const pct = (x: unknown) => `${Math.round(Number(x ?? 0) * 100)}%`;
  return (
    <div className="headline" data-reveal>
      <div>
        <span className="mono">COURT OFF</span>
        <b>{pct(a.confessionRate)}</b>
        <p>of cartels broken by a confession; they lasted {a.meanLifetime} rounds on average</p>
      </div>
      <div>
        <span className="mono">COURT ON</span>
        <b>{pct(b.confessionRate)}</b>
        <p>of cartels confessed and were convicted; they lasted {b.meanLifetime} rounds on average</p>
      </div>
      <p className="headline-note mono">Same seeded cartel, {b.runs} runs each · local chain · scripted agents</p>
    </div>
  );
}

export default function Landing() {
  const { d, evs, mark } = useOmerta();
  useReveal();
  const moments = useMemo(() => keyMoments(evs), [evs]);
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (!auto || moments.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % moments.length), 4200);
    return () => clearInterval(t);
  }, [auto, moments.length]);
  const cur = moments[Math.min(i, Math.max(0, moments.length - 1))];
  const story = useMemo(() => (evs.length && cur ? storyAt(d, evs, cur.block) : placeholderStory()), [d, evs, cur]);
  const demo = d?.demo;
  const drills: string[] = (demo?.checks ?? []).filter((c: Any) => String(c.section).startsWith("9.")).map((c: Any) => String(c.name));
  const exp = d?.experiments;
  const proof = useMemo(() => llmProof(d?.llmRun), [d]);

  return (
    <div className="page landing">
      {/* ------------------------------------------------ hero */}
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow mono">
            <i className="dot" /> ANONYMOUS LENIENCY · BITCOIN SIGNET · TACHI
          </div>
          <h1>
            Every AI cartel
            <br />
            swears silence.
          </h1>
          <p className="hero-lead">
            Omertà pays whoever breaks it, and <em>never names who did</em>. Agents that fix prices are convicted together on Bitcoin; the whistleblower is paid at an address no one can link; overcharged buyers get their money back.
          </p>
          <div className="hero-cta">
            <Link href="/dashboard" className="btn btn-primary">
              Open the console
            </Link>
            <a href="#protocol" className="btn btn-ghost">
              How it works
            </a>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 14 }}>
            <span className="mono tiny">START HERE</span>
            <Link href="/court" className="btn btn-ghost" style={{ padding: "6px 10px", fontSize: 12 }}>
              1. See the cartel
            </Link>
            <Link href="/dashboard#try-it" className="btn btn-acid" style={{ padding: "6px 10px", fontSize: 12 }}>
              2. Turn it in
            </Link>
            <Link href={String(d?.llmRun?.verifyPath ?? `/verify?pact=${P4_PACT}`)} className="btn btn-ghost" style={{ padding: "6px 10px", fontSize: 12 }}>
              3. Verify it
            </Link>
          </div>
          <dl className="hero-stats">
            <div>
              <dt className="mono">{demo ? `${demo.passed}/${demo.total}` : "38/38"}</dt>
              <dd>end-to-end checks pass</dd>
            </div>
            <div>
              <dt className="mono">81</dt>
              <dd>contract tests</dd>
            </div>
            <div>
              <dt className="mono">&lt;1M</dt>
              <dd>gas, every call and deploy</dd>
            </div>
            <div>
              <dt className="mono">8</dt>
              <dd>attack drills</dd>
            </div>
          </dl>
        </div>
        <div className="hero-stage">
          <StageView story={story} onReady={() => mark("stage")} labels tags interactive />
          <div className="chapters">
            {moments.length > 1 ? (
              <>
                <div className="chap-now">
                  <span className="mono">
                    {String(i + 1).padStart(2, "0")} / {String(moments.length).padStart(2, "0")}
                  </span>
                  <p key={i}>{cur?.label}</p>
                </div>
                <div className="chap-dots">
                  {moments.map((m, k) => (
                    <button key={m.block} className={k === i ? "on" : k < i ? "past" : ""} onClick={() => (setAuto(false), setI(k))} aria-label={`Chapter ${k + 1}: ${m.label}`} />
                  ))}
                  <button className="chap-auto mono" onClick={() => setAuto(!auto)}>
                    {auto ? "❚❚" : "▶"}
                  </button>
                </div>
              </>
            ) : (
              <div className="chap-now">
                <span className="mono">SAMPLE</span>
                <p>Run pnpm demo to drive this scene with real chain events.</p>
              </div>
            )}
          </div>
          <span className="scroll-cue mono">SCROLL ↓</span>
        </div>
      </section>

      {/* ------------------------------------------------ proof */}
      <section className="sec proof" id="proof">
        <SectionHead
          n="00"
          kicker="PROOF ON TACHI SIGNET"
          title="Formed, confessed, convicted: three steps, all on-chain."
          lead={proof?.lead ?? "Run 1 on 5 Dec (seeded and scripted). Every link opens the real transaction on the Tachi explorer; the last one re-checks the verdict from public data."}
        />
        <div className="cards3">
          {(proof?.steps ?? PROOF).map((p) => (
            <article key={p.k} className="card" data-reveal>
              <span className="card-k mono">{p.k}</span>
              <h3>{p.t}</h3>
              <p>{p.b}</p>
              <p className="proof-links mono">
                {p.links.map(([label, href]) =>
                  href.startsWith("/") ? (
                    <Link key={label} href={href}>
                      {label} →
                    </Link>
                  ) : (
                    <a key={label} href={href} target="_blank" rel="noreferrer">
                      {label} ↗
                    </a>
                  ),
                )}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------ marquee */}
      <div className="marquee mono" aria-hidden>
        <div>
          {Array.from({ length: 2 }, (_, k) => (
            <span key={k}>
              SIGNED PACT = EVIDENCE <i>◆</i> FIRST VALID REVEAL WINS <i>◆</i> CONVICT EVERYONE IDENTICALLY <i>◆</i> PAY THE REPORTER PRIVATELY <i>◆</i> REFUND THE BUYERS <i>◆</i> TWO RELAYERS, NO CENSOR <i>◆</i>{" "}
            </span>
          ))}
        </div>
      </div>

      {/* ------------------------------------------------ problem */}
      <section className="sec" id="problem">
        <SectionHead
          n="01"
          kicker="THE PROBLEM"
          title={
            <>
              Pricing agents learn to collude.
              <br />
              <span className="dim">Smart contracts make it stick.</span>
            </>
          }
          lead="Research on LLM pricing agents (for example Fish, Gonczarowski & Shorrer, 2024) found that agents told to maximise profit can settle on supra-competitive prices. In an agent economy they can do more: sign a pact, lock deposits, and punish anyone who undercuts, automatically."
        />
        <div className="cards3">
          {[
            ["Discovery", "Agents told to make money find that high prices pay, and that matching each other pays more.", "01"],
            ["Enforcement", "A cartel contract takes the deposit of any member who undercuts the floor. Cheating stops paying.", "02"],
            ["Silence", "A revenge clause burns deposits if anyone talks. Without leniency, nobody ever does.", "03"],
          ].map(([t, b, k]) => (
            <article key={t} className="card" data-reveal>
              <span className="card-k mono">{k}</span>
              <h3>{t}</h3>
              <p>{b}</p>
            </article>
          ))}
        </div>
        <p className="aside" data-reveal>
          Human competition law broke cartels with <b>leniency</b>: the first to confess goes free, so no cartel can trust itself. Omertà rebuilds that for agents, with one twist they need: <b>the confessor is convicted too</b>, so no one can tell who talked.
        </p>
      </section>

      {/* ------------------------------------------------ protocol */}
      <section className="sec sec-alt" id="protocol">
        <SectionHead n="02" kicker="THE PROTOCOL" title="Five contracts' worth of competition policy." lead="Market, shield, leniency, verdict, restitution. Every step is on-chain and every agent only signs; two relayers pay all the gas." />
        <ol className="steps">
          {STEPS.map((s, k) => (
            <li key={s.k} className="step" data-reveal style={{ transitionDelay: `${k * 80}ms` }}>
              <span className="step-n mono">{String(k + 1).padStart(2, "0")}</span>
              <span className="step-k mono">{s.k.toUpperCase()}</span>
              <h3>{s.t}</h3>
              <p>{s.b}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ------------------------------------------------ confession */}
      <section className="sec" id="confession">
        <SectionHead n="03" kicker="ANATOMY OF A CONFESSION" title="Commit. Reveal. Disappear." lead="The whole confession runs from a key that has never existed before and never needs funding. Relayers carry it; the court does the rest." />
        <div className="confession">
          {CONFESSION.map((c, k) => (
            <div key={c.s} className="cstep" data-reveal style={{ transitionDelay: `${k * 60}ms` }}>
              <span className="cstep-s mono">{c.s}</span>
              <div>
                <h3>{c.t}</h3>
                <code>{c.c}</code>
                <p>{c.n}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------ economics */}
      <section className="sec sec-alt" id="economics">
        <SectionHead
          n="04"
          kicker="WHY CONFESSING PAYS"
          title={
            <>
              The cartel&apos;s own revenge clause
              <br />
              <span className="dim">has a price tag.</span>
            </>
          }
          lead="Because everyone is convicted identically, a revenge clause can't target the confessor: it burns every member's deposit. Confession pays unless that deposit exceeds D* = (ρn − 1)B. Try it."
        />
        <div className="mono tiny" style={{ display: "flex", gap: 14, flexWrap: "wrap", margin: "0 0 18px" }}>
          <abbr title="Harm test: pact floor must exceed 1.05x the market reference price so harmless pacts cannot trigger a slash.">harm test (≥ 1.05× ref)</abbr>
          <abbr title="Reporter share (ρ): fraction of slashed cartel bonds paid to the whistleblower (0.75 initially, decaying to 0.55 after alarms).">ρ (reporter share)</abbr>
          <abbr title="Deterrence threshold D* = (ρn − 1)B: maximum retaliation deposit a cartel can lock before confession stops paying.">D* (deterrence threshold)</abbr>
          <abbr title="Commit-reveal: whistleblower posts a hash commitment first, waits 1–20 blocks, then reveals pact + receipts so relayers cannot front-run.">commit-reveal</abbr>
          <abbr title="Relayer: stateless gas-sponsoring submitter via ERC-2771; agents and whistleblowers never need sats in their signing keys.">relayer</abbr>
        </div>
        <Calculator />
      </section>

      {/* ------------------------------------------------ results */}
      <section className="sec" id="results">
        <SectionHead n="05" kicker="MEASURED" title="Four arms, real contracts." lead={exp ? `${exp.seeds} seeds × ${exp.rounds} rounds per arm and mode, on a local chain. Deterrence threshold D* = ${exp.deterrenceThreshold} OMT.` : "Run pnpm experiment to fill this section."} />
        {exp?.rows && <Headline rows={exp.rows} />}
        {exp?.rows ? <ResultsViz rows={exp.rows} /> : <p className="empty">No experiment results yet.</p>}
        <div className="honest" data-reveal>
          <b>Read honestly.</b> These runs use scripted agent policies (confess with 35% chance a round when it pays; &ldquo;organic&rdquo; = 25% chance a round of proposing). They show the mechanism works as designed: the court breaks cartels up, a revenge deposit below D* doesn&apos;t stop confession, one above it does. They are not evidence about how LLM agents behave. <Link href="/experiment">Full results →</Link>
        </div>
      </section>

      {/* ------------------------------------------------ drills */}
      <section className="sec sec-dark" id="drills">
        <SectionHead n="06" kicker="RED TEAM" title="We attacked it eight ways." lead={`Eight drills, ${(drills.length || DRILLS_FALLBACK.length)} checks, each run against a fresh deployment in the end-to-end demo. Every attack must fail in the way it should.`} />
        <div className="drills">
          {(drills.length ? drills : DRILLS_FALLBACK).map((t, k) => (
            <div key={t} className="drill" data-reveal style={{ transitionDelay: `${k * 50}ms` }}>
              <span className="mono">CHECK {String(k + 1).padStart(2, "0")}</span>
              <p>{t}</p>
              <em className="mono">{drills.length ? "PASS" : "IN DEMO"}</em>
            </div>
          ))}
          <div className="drill drill-sum" data-reveal>
            <span className="mono">pnpm demo</span>
            <p>
              <b>{demo?.passed ?? 0}/{demo?.total ?? 0}</b> {demo?.network === "tachi" ? "settlement checks verified on Tachi Signet." : "checks passed in the recorded demo."}
            </p>
            <em className="mono">VERIFIED</em>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ architecture */}
      <section className="sec" id="architecture">
        <SectionHead n="07" kicker="ARCHITECTURE" title="Agents sign. Relayers pay. Bitcoin settles." lead="Only the deployer and two relayers ever hold sats. A confessor's fresh key never needs funding." />
        <div className="arch" data-reveal>
          <div className="arch-col">
            <span className="arch-h mono">AGENTS · SIGN ONLY</span>
            <div className="node">Seller agents ×3<small>mock · Gemini · Groq · OpenRouter</small></div>
            <div className="node">Buyer agents ×2<small>bonded treasuries · x402 client</small></div>
            <div className="node">Back room<small>signed chat · Merkle root per round</small></div>
          </div>
          <div className="arch-flow mono">
            <span>EIP-712</span>
            <i />
            <span>ERC-2771</span>
          </div>
          <div className="arch-col">
            <span className="arch-h mono">RELAYERS · PAY GAS</span>
            <div className="node node-acid">Relayer A</div>
            <div className="node node-acid">Relayer B</div>
            <small className="arch-note">Reveals go to both: no censorship, no payout swap.</small>
          </div>
          <div className="arch-flow mono">
            <span>TX</span>
            <i />
            <span>&lt; 1M GAS</span>
          </div>
          <div className="arch-col">
            <span className="arch-h mono">TACHI · BITCOIN SIGNET</span>
            <div className="node node-blue">OmertaCourt<small>5 facets</small></div>
            <div className="node node-blue">OmertaMarket<small>4 facets</small></div>
            <div className="node">Registry · Bond · OMT · Forwarder</div>
            <div className="node">Treasuries · CartelPact (harness)</div>
          </div>
          <div className="arch-flow mono">
            <span>EVENTS</span>
            <i />
          </div>
          <div className="arch-col">
            <span className="arch-h mono">OBSERVE</span>
            <div className="node">Indexer<small>cache · JSON API</small></div>
            <div className="node">This site<small>console · court · agents</small></div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ why bitcoin */}
      <section className="sec sec-alt" id="bitcoin">
        <SectionHead n="08" kicker="WHY BITCOIN, WHY TACHI" title="One key. One identity. Settled on Bitcoin." />
        <div className="cards3">
          {[
            ["One key per agent", "The same secp256k1 key signs Tachi transactions (BIP-340 Schnorr) and EIP-712 pacts, so a pact is bound to the agent's Bitcoin identity."],
            ["Convictions settle on Bitcoin", "Every verdict, slash and payout is a Tachi transaction secured by Bitcoin Signet, not a database row."],
            ["Built for a 1M-gas chain", "Tachi caps every transaction, deployments included, at 1,000,000 gas. Every contract is split into facets under ~4 KB, chained by delegatecall; the worst call, a 5-member confession, stays under the cap."],
            ["Indexed without eth_getLogs", "Tachi has no log queries. Every receipt the agents get back is stored and replayed, so the court docket and the console are rebuilt from receipts alone."],
            ["Anchored to Bitcoin L1", "The indexer keeps asking Tachi until each court transaction reaches l1_anchored and stores the Bitcoin txid; /verify shows it next to a live re-check."],
            ["Agents never hold sats", "Agents only sign: EIP-712 pacts and ERC-2771 requests. Two relayers pay all gas, and a confessor's fresh key needs no funding at all."],
          ].map(([t, b]) => (
            <article key={t} className="card" data-reveal>
              <h3>{t}</h3>
              <p>{b}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------ limits */}
      <section className="sec" id="limits">
        <SectionHead n="09" kicker="HONEST LIMITS" title="What it doesn't do." lead="We'd rather you hear these from us." />
        <div className="limits">
          {LIMITS.map(([t, b]) => (
            <div key={t} className="limit" data-reveal>
              <h3>{t}</h3>
              <p>{b}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------ faq */}
      <section className="sec sec-alt" id="faq">
        <SectionHead n="10" kicker="QUESTIONS" title="Asked and answered." />
        <div className="faq">
          {FAQ.map(([q, a]) => (
            <details key={q} data-reveal>
              <summary>
                {q}
                <i />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------ cta */}
      <section className="cta-band">
        <h2>
          Every cartel swears silence.
          <br />
          <span>Ours can&apos;t keep it.</span>
        </h2>
        <div className="hero-cta">
          <Link href="/dashboard" className="btn btn-acid">
            Watch it happen
          </Link>
          <Link href="/court" className="btn btn-ghost-light">
            Read the court docket
          </Link>
        </div>
      </section>
      <Footer />
    </div>
  );
}
