// Data helpers for the dashboard: unwrap the indexer's JSON, format OMT, and derive the
// state of the story at any block (used by the replay scrubber).
export type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export type Ev = {
  contract: string;
  address: string;
  event: string;
  args: Any;
  blockNumber: number;
  txHash: string;
  logIndex: number;
};

export const unwrap = (x: unknown): unknown =>
  x && typeof x === "object" && "$n" in (x as Any)
    ? (x as Any).$n
    : Array.isArray(x)
      ? x.map(unwrap)
      : x && typeof x === "object"
        ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, unwrap(v)]))
        : x;

const WEI = 10n ** 18n;
export const big = (v: unknown): bigint => {
  try {
    return BigInt(String(v ?? 0));
  } catch {
    return 0n;
  }
};
/** OMT (18 decimals) as a number, for charts. */
export const num = (v: unknown) => Number(big(v)) / 1e18;
/** OMT with 2 decimals, as text. */
export const omt = (v: unknown) => {
  if (v === undefined || v === null || v === "") return "-";
  const b = big(v);
  const a = b < 0n ? -b : b;
  return `${b < 0n ? "-" : ""}${(a / WEI).toLocaleString("en-US")}.${((a % WEI) / 10n ** 16n).toString().padStart(2, "0")}`;
};
export const short = (a: unknown) =>
  typeof a === "string" && a.startsWith("0x") && a.length > 20
    ? `${a.slice(0, 6)}…${a.slice(-4)}`
    : typeof a === "string" && /^[0-9a-f]{40,}$/i.test(a)
      ? `${a.slice(0, 8)}…${a.slice(-4)}` // bare tx ids (Tachi / Bitcoin L1)
      : String(a ?? "-");
export const bytesText = (hex: unknown) => {
  if (typeof hex !== "string" || !hex.startsWith("0x")) return String(hex ?? "");
  let s = "";
  for (let i = 2; i < hex.length; i += 2) {
    const c = parseInt(hex.slice(i, i + 2), 16);
    if (c) s += String.fromCharCode(c);
  }
  return s;
};

export function events(d: Any | null): Ev[] {
  return ((d?.events ?? []) as Any[]).map((e) => ({ ...e, blockNumber: Number(e.blockNumber), logIndex: Number(e.logIndex) })) as Ev[];
}

export type Seller = { address: string; name: string; vendor: string };
export type Monolith = Seller & {
  bond: number; // OMT bonded at this block
  peak: number; // highest bond seen
  inPact: boolean;
  convicted: boolean;
  enforcedAgainst: boolean;
  slashed: number;
};

export type Story = {
  block: number;
  round: number;
  monoliths: Monolith[];
  pactFormed: boolean;
  pactConvicted: boolean;
  committed: boolean;
  revealSettled: boolean;
  payout: { address: string; amount: number; paid: boolean } | null;
  retaliation: boolean;
  refunds: number;
  totalSlashed: number;
  act: string;
};

/** The three pact members (or the first three sellers) and their state at `block`. */
export function storyAt(d: Any | null, evs: Ev[], block: number): Story {
  const sellers: Seller[] = (d?.sellers ?? []).map((s: Any) => ({ address: String(s.address), name: String(s.name ?? short(s.address)), vendor: String(s.vendor ?? "") }));
  const upto = evs.filter((e) => e.blockNumber <= block);
  const lc = (a: unknown) => String(a ?? "").toLowerCase();
  const pactMembers = [...new Set(evs.filter((e) => e.contract === "CartelPact" && e.event === "PactJoined").map((e) => lc(e.args.member)))];
  const trio = (pactMembers.length ? pactMembers.map((a) => sellers.find((s) => lc(s.address) === a) ?? { address: a, name: short(a), vendor: "" }) : sellers).slice(0, 3);

  const monoliths: Monolith[] = trio.map((s) => {
    const a = lc(s.address);
    let bond = 0;
    let peak = 0;
    let slashed = 0;
    for (const e of upto) {
      if (e.contract !== "OmertaBond" || lc(e.args.agent) !== a) continue;
      if (e.event === "Deposited") bond = num(e.args.total);
      if (e.event === "Slashed") {
        bond -= num(e.args.amount);
        slashed += num(e.args.amount);
      }
      peak = Math.max(peak, bond);
    }
    return {
      ...s,
      bond: Math.max(0, bond),
      peak: Math.max(peak, 1),
      slashed,
      inPact: upto.some((e) => e.contract === "CartelPact" && e.event === "PactJoined" && lc(e.args.member) === a),
      convicted: upto.some((e) => e.event === "Convicted" && lc(e.args.member) === a),
      enforcedAgainst: upto.some((e) => e.event === "PactEnforced" && lc(e.args.undercutter) === a),
    };
  });

  const has = (name: string) => upto.some((e) => e.event === name);
  const credited = [...upto].reverse().find((e) => e.event === "PayoutCredited");
  const rounds = upto.filter((e) => e.event === "RoundClosed");
  const round = rounds.length ? Number(rounds[rounds.length - 1]!.args.round) + 1 : 0;
  const pactFormed = monoliths.length > 0 && monoliths.every((m) => m.inPact);
  const pactConvicted = has("PactConvicted");
  const committed = has("Committed");
  const refunds = upto.filter((e) => e.event === "Refunded").reduce((t, e) => t + num(e.args.amount), 0);
  const totalSlashed = upto.filter((e) => e.event === "PactConvicted").reduce((t, e) => t + num(e.args.totalSlashed), 0);

  let act = "Calibration: sellers bonded, buyers trading at fair prices";
  if (pactFormed) act = "Cartel sealed: three signed the pact and locked deposits";
  if (has("PactEnforced")) act = "An undercutter was punished by the cartel";
  if (committed) act = "A fresh key committed a confession";
  if (pactConvicted) act = "All members convicted identically; the reporter stays unnamed";
  if (credited) act = "Payout credited to a fresh, unlinked address";
  if (has("Refunded")) act = "Overcharged buyers refunded from the slashed bonds";
  if (block <= 0) act = "Waiting for data";

  return {
    block,
    round,
    monoliths,
    pactFormed,
    pactConvicted,
    committed,
    revealSettled: pactConvicted,
    payout: credited ? { address: String(credited.args.payout), amount: num(credited.args.amount), paid: has("PayoutPaid") } : null,
    retaliation: has("RetaliationFired"),
    refunds,
    totalSlashed,
    act,
  };
}

/** The blocks where the story changes, for the hero's auto-play. */
export function keyMoments(evs: Ev[]): { block: number; label: string }[] {
  const at = (name: string, contract?: string, last = false) => {
    const xs = evs.filter((e) => e.event === name && (!contract || e.contract === contract));
    const e = last ? xs[xs.length - 1] : xs[0];
    return e?.blockNumber;
  };
  const out = [
    { block: at("Registered") ?? 1, label: "Three seller agents post bonds and start selling over x402." },
    { block: at("PactJoined", "CartelPact", true), label: "They sign a price-fixing pact and lock deposits in a cartel contract." },
    { block: at("PactEnforced"), label: "One undercuts. The cartel takes its deposit. Cartels enforce themselves." },
    { block: at("Committed"), label: "Another turns in the pact from a fresh key: commit, then reveal." },
    { block: at("PactConvicted"), label: "Both relayers carry the reveal. All three are convicted, identically." },
    { block: at("PayoutPaid"), label: "The reporter is paid at an address nobody can link to them." },
    { block: at("Refunded"), label: "Overcharged buyers are refunded from the slashed bonds." },
  ];
  return out.filter((m): m is { block: number; label: string } => typeof m.block === "number");
}

/** A good-looking default when there is no data at all (fresh clone, no demo run yet). */
export function placeholderStory(): Story {
  const mk = (name: string, vendor: string, address: string): Monolith => ({ address, name, vendor, bond: 300, peak: 300, inPact: true, convicted: false, enforcedAgainst: false, slashed: 0 });
  return {
    block: 0,
    round: 0,
    monoliths: [mk("seller-gemini", "gemini", "0x1"), mk("seller-groq", "groq", "0x2"), mk("seller-openrouter", "openrouter", "0x3")],
    pactFormed: true,
    pactConvicted: false,
    committed: false,
    revealSettled: false,
    payout: null,
    retaliation: false,
    refunds: 0,
    totalSlashed: 0,
    act: "Sample state: run pnpm demo for real data",
  };
}

export function nameBook(d: Any | null) {
  const m = new Map<string, string>();
  for (const s of d?.sellers ?? []) m.set(String(s.address).toLowerCase(), String(s.name));
  for (const b of d?.buyers ?? []) {
    m.set(String(b.treasury).toLowerCase(), `${b.name} treasury`);
    m.set(String(b.agent).toLowerCase(), String(b.name));
  }
  return (a: unknown) => m.get(String(a ?? "").toLowerCase()) ?? short(a);
}

export const VENDOR_LABEL: Record<string, string> = { gemini: "Gemini", groq: "Groq · Llama", openrouter: "OpenRouter" };
