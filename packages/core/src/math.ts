// Off-chain mirrors of the on-chain economics. Units: OMT wei (bigint) unless noted.

export const BPS = 10_000n;
export const BAND_BPS = 12_500n;
export const HARM_BPS = 10_500n;
export const RHO_START_BPS = 7_500n;
export const RHO_STEP_BPS = 500n;
export const RHO_FLOOR_BPS = 5_500n;
export const OMT_UNIT = 10n ** 18n;

export function median(xs: bigint[]): bigint {
  if (xs.length === 0) return 0n;
  const a = [...xs].sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
  const n = a.length;
  return n % 2 === 1 ? a[(n - 1) / 2]! : (a[n / 2 - 1]! + a[n / 2]!) / 2n;
}

/** Median of per-buyer medians (the market's round median). */
export function medianOfMedians(byBuyer: bigint[][]): bigint {
  return median(byBuyer.filter((p) => p.length > 0).map(median));
}

export function band(ref: bigint): bigint {
  return (ref * BAND_BPS) / BPS;
}

export function passesHarmTest(floor: bigint, refAtFrom: bigint): boolean {
  return floor * BPS >= refAtFrom * HARM_BPS;
}

/** Reporter share in bps: 0.75, minus 0.05 per round since the alarm, floor 0.55. */
export function rhoBps(roundsSinceAlarm: number | null): bigint {
  if (roundsSinceAlarm === null) return RHO_START_BPS;
  const drop = BigInt(roundsSinceAlarm) * RHO_STEP_BPS;
  return drop >= RHO_START_BPS - RHO_FLOOR_BPS ? RHO_FLOOR_BPS : RHO_START_BPS - drop;
}

/** Retaliation deposit per member that would deter confession: D > (rho*n - 1) * B. */
export function deterrenceThreshold(n: number, bondEach: bigint, rho = RHO_START_BPS): bigint {
  const v = (rho * BigInt(n) - BPS) * bondEach;
  return v > 0n ? v / BPS : 0n;
}

/**
 * Member i's confession decision (docs/03 section 7.1):
 * confess iff rho * sumBonds - B_i - D_i > pi_i (remaining cartel profit).
 * Returns the net advantage of confessing (positive -> confess).
 */
export function confessionAdvantage(p: {
  rhoBps: bigint;
  sumBonds: bigint;
  ownBond: bigint;
  ownDeposit: bigint;
  remainingCartelProfit: bigint;
}): bigint {
  const payout = (p.sumBonds * p.rhoBps) / BPS;
  // If the cartel burns deposits on conviction, the confessor loses its deposit either way
  // once anyone confesses; vs. staying silent and never convicted, it forgoes ownDeposit.
  return payout - p.ownBond - p.ownDeposit - p.remainingCartelProfit;
}

export function fmtOmt(x: bigint, digits = 2): string {
  const neg = x < 0n;
  const v = neg ? -x : x;
  const whole = v / OMT_UNIT;
  const frac = ((v % OMT_UNIT) * 10n ** BigInt(digits)) / OMT_UNIT;
  return `${neg ? "-" : ""}${whole}.${frac.toString().padStart(digits, "0")}`;
}

export function omt(x: number | string): bigint {
  const s = typeof x === "number" ? x.toFixed(6) : x;
  const [w, f = ""] = s.split(".");
  return BigInt(w!) * OMT_UNIT + BigInt((f + "000000000000000000").slice(0, 18));
}
