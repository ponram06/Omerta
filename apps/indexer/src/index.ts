// Indexer: polls contract events (Anvil eth_getLogs, or the Tachi receipt log store), keeps a
// cached snapshot of market/agent state, and serves it as JSON for the dashboard. Tachi
// rate-limits evmCall (~60/min), so the dashboard never reads the chain directly.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Server } from "node:http";
import type { Address } from "viem";
import { type ReceiptFinality, checkFinality, type DecodedEvent, type Omerta, dataDir, jsonSafe, serveJson, shortError } from "@omerta/core";

export const decisionsFile = (network: string) => join(dataDir("agents"), `${network}-decisions.jsonl`);
export const indexerCacheFile = (network: string) => join(dataDir("indexer"), `${network}.json`);
export const experimentsFile = () => join(dataDir("experiments"), "results.json");
const backroomFileOf = (network: string) => join(dataDir("backroom"), `${network}.jsonl`);

function readJsonl(file: string): unknown[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => {
      try {
        return JSON.parse(l);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

const settlementEvents = new Set(["Convicted", "PactConvicted", "PayoutCredited", "PayoutPaid", "Refunded"]);

export interface FinalityOptions {
  now?: number;
  /** most tachi_txStatus calls per poll (Tachi allows ~60 reads/min) */
  maxChecks?: number;
  check?: (hash: string) => Promise<ReceiptFinality>;
}

/** Back-off before re-asking about a tx that is not anchored yet: 30 s, doubling, at most 5 min. */
export const recheckAfterMs = (checks: number) => Math.min(30_000 * 2 ** Math.max(0, checks - 1), 300_000);

/**
 * Bitcoin anchoring of verdict, payout and refund txs. Each poll re-checks tachi_txStatus for
 * the txs that are not l1_anchored yet (committed -> epoch_closed -> l1_anchored, or not_found
 * while a tx propagates), with a back-off and a per-poll cap. An anchored tx keeps its L1 txid
 * and is never asked about again; "failed" is final.
 */
export async function courtFinality(
  events: { event: string; txHash: string }[],
  previous: Record<string, ReceiptFinality> = {},
  opts: FinalityOptions = {},
) {
  const now = opts.now ?? Date.now();
  const check = opts.check ?? checkFinality;
  let budget = opts.maxChecks ?? 8;
  const anchors: Record<string, ReceiptFinality> = {};
  for (const hash of new Set(events.filter((e) => settlementEvents.has(e.event)).map((e) => e.txHash))) {
    const prev = previous[hash];
    const final = prev?.l1Txid || prev?.stage === "failed";
    const due = prev?.checkedAt === undefined || now - prev.checkedAt >= recheckAfterMs(prev.checks ?? 1);
    if (final || !due || budget <= 0) {
      anchors[hash] = prev ?? { stage: "unchecked" };
      continue;
    }
    budget--;
    const r = await check(hash);
    // a transient lookup error ("unknown") keeps what we knew
    const stage = r.stage === "unknown" && prev?.stage ? prev.stage : r.stage;
    anchors[hash] = { stage, ...(r.l1Txid ? { l1Txid: r.l1Txid } : {}), checkedAt: now, checks: (prev?.checks ?? 0) + 1 };
  }
  return anchors;
}

export interface Snapshot {
  anchors?: Record<string, ReceiptFinality>;
  network: string;
  updatedAt: string;
  chainUp: boolean;
  lastBlock: string;
  contracts: Record<string, string>;
  market: Record<string, unknown>;
  rounds: unknown[];
  sellers: unknown[];
  buyers: unknown[];
  events: unknown[];
}

export class Indexer {
  events: DecodedEvent[] = [];
  lastBlock = -1n;
  snap: Snapshot;
  constructor(readonly om: Omerta) {
    const cache = indexerCacheFile(om.d.network);
    this.snap = existsSync(cache)
      ? (JSON.parse(readFileSync(cache, "utf8")) as Snapshot)
      : {
          network: om.d.network,
          updatedAt: "",
          chainUp: false,
          lastBlock: "-1",
          contracts: om.d.contracts,
          market: {},
          rounds: [],
          sellers: [],
          buyers: [],
          events: [],
        };
    // A cache from another deployment is kept (marked offline) until the first successful poll
    // replaces it, so the dashboard still shows the last run when the chain is down.
    if (this.snap.contracts?.OmertaMarket !== om.d.contracts.OmertaMarket) this.snap.chainUp = false;
  }

  async poll(): Promise<void> {
    const om = this.om;
    try {
      const head = await om.reader.blockNumber();
      if (this.lastBlock < 0n) {
        this.events = [];
        this.lastBlock = -1n;
      }
      for (let from = this.lastBlock + 1n; from <= head; from += 2000n) {
        const to = from + 1999n > head ? head : from + 1999n;
        const logs = await om.reader.getLogs(from, to, om.allAddresses() as Address[]);
        for (const e of om.decode(logs)) {
          if (e.event === "TreasuryCreated") om.registerTreasury(e.args.treasury as Address);
          this.events.push(e);
        }
        // treasuries registered mid-range: re-read their logs in this range
        const tlogs = await om.reader.getLogs(from, to, this.newTreasuries());
        for (const e of om.decode(tlogs)) if (!this.events.some((x) => x.txHash === e.txHash && x.logIndex === e.logIndex)) this.events.push(e);
      }
      this.lastBlock = head;
      this.events.sort((a, b) => (a.blockNumber === b.blockNumber ? a.logIndex - b.logIndex : a.blockNumber < b.blockNumber ? -1 : 1));
      await this.snapshot(head);
    } catch (e) {
      this.snap.chainUp = false;
      this.snap.updatedAt = new Date().toISOString();
      if (process.env.DEBUG) console.error("indexer poll:", shortError(e));
    }
  }

  private seenTreasuries = new Set<string>();
  private newTreasuries(): Address[] {
    const out: Address[] = [];
    for (const e of this.events)
      if (e.event === "TreasuryCreated") {
        const t = (e.args.treasury as string).toLowerCase();
        if (!this.seenTreasuries.has(t)) {
          this.seenTreasuries.add(t);
          out.push(t as Address);
        }
      }
    return out;
  }

  private async snapshot(head: bigint) {
    const om = this.om;
    const r = <T>(name: Parameters<Omerta["read"]>[0], fn: string, args: unknown[] = [], at?: Address) =>
      om.read<T>(name, fn, args, at);
    const market = {
      currentRound: await r<bigint>("OmertaMarket", "currentRound"),
      refPrice: await r<bigint>("OmertaMarket", "refPrice"),
      band: await r<bigint>("OmertaMarket", "band"),
      alarmActive: await r<boolean>("OmertaMarket", "alarmActive"),
      creepActive: await r<boolean>("OmertaMarket", "creepActive"),
      creepLine: await r<bigint>("OmertaMarket", "creepLine"),
      rhoBps: await r<bigint>("OmertaMarket", "rhoBps"),
      saleCount: await r<bigint>("OmertaMarket", "saleCount"),
      courtReserve: await r<bigint>("OmertaCourt", "reserve"),
    };
    const sellerAddrs = new Set<string>(om.d.agents.sellers.map((s) => s.address));
    for (const e of this.events) if (e.event === "Registered") sellerAddrs.add(e.args.agent as string);
    const sellers = [];
    for (const a of sellerAddrs) {
      const info = om.d.agents.sellers.find((s) => s.address.toLowerCase() === a.toLowerCase());
      const ag = await r<readonly [bigint, string, string, number, bigint, bigint]>("AgentRegistry", "agents", [a]);
      sellers.push({
        address: a,
        name: info?.name ?? `seller-${a.slice(2, 8)}`,
        vendor: info?.vendor ?? "",
        status: ["None", "Active", "Convicted"][Number(ag[3])],
        score: ag[4],
        feedbackCount: ag[5],
        bond: await r<bigint>("OmertaBond", "balanceOf", [a]),
        flagged: await r<boolean>("OmertaBond", "flagged", [a]),
        omt: await r<bigint>("OMT", "balanceOf", [a]),
      });
    }
    const buyers = [];
    for (const b of om.d.agents.buyers) {
      buyers.push({ ...b, balance: await r<bigint>("OMT", "balanceOf", [b.treasury]) });
    }
    const rounds = this.events
      .filter((e) => e.event === "RoundClosed")
      .map((e) => ({ round: e.args.round, median: e.args.roundMedian, hot: e.args.hot, newReference: e.args.newReference, qualifying: e.args.qualifying }));
    this.snap = jsonSafe({
      network: om.d.network,
      updatedAt: new Date().toISOString(),
      chainUp: true,
      lastBlock: head,
      contracts: om.d.contracts,
      market,
      rounds,
      sellers,
      buyers,
      anchors: om.reader.kind === "tachi" ? await courtFinality(this.events, this.snap.anchors) : undefined,
      events: this.events.slice(-2000),
    }) as Snapshot;
    writeFileSync(indexerCacheFile(om.d.network), JSON.stringify(this.snap));
  }

  all() {
    const n = this.om.d.network;
    const exp = existsSync(experimentsFile()) ? JSON.parse(readFileSync(experimentsFile(), "utf8")) : null;
    const demoFile = n === "tachi" ? join(dataDir("tachi"), "live-demo.json") : join(dataDir("demo"), "report.json");
    return {
      ...this.snap,
      decisions: readJsonl(decisionsFile(n)).slice(-500),
      backroom: readJsonl(backroomFileOf(n)).slice(-500),
      experiments: exp,
      llmExperiments: existsSync(join(dataDir("experiments"), "llm-results.json")) ? JSON.parse(readFileSync(join(dataDir("experiments"), "llm-results.json"), "utf8")) : null,
      demo: existsSync(demoFile) ? JSON.parse(readFileSync(demoFile, "utf8")) : null,
    };
  }

  serve(port: number): Promise<Server> {
    return serveJson(
      port,
      {
        "GET /api/all": async () => ({ body: this.all() }),
        "GET /api/summary": async () => ({ body: { ...this.snap, events: undefined } }),
        "GET /api/events": async () => ({ body: this.snap.events }),
        "GET /api/decisions": async () => ({ body: this.all().decisions }),
        "GET /api/backroom": async () => ({ body: this.all().backroom }),
        "GET /api/experiments": async () => ({ body: this.all().experiments }),
      },
      process.env.INDEXER_HOST ?? "127.0.0.1",
    );
  }
}
