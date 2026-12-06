"use client";
// One data source for every page: the live indexer, else the repo's data/ files (/api/snapshot),
// else the demo snapshot bundled in /public (so a hosted copy is never empty). Also tracks the
// loading milestones the intro screen waits for.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { type Any, type Ev, events, unwrap } from "./lib";

// The local indexer is only tried when the site itself runs on this machine; a hosted copy
// (Vercel) never probes 127.0.0.1, which would trigger the browser's local-network prompt.
const INDEXER_ENV = process.env.NEXT_PUBLIC_INDEXER_URL;
const indexerUrl = () =>
  INDEXER_ENV ?? (typeof window !== "undefined" && ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname) ? "http://127.0.0.1:4400" : null);

export const POLL_MS = 12_000;

export type Source = "connecting" | "indexer" | "files" | "bundled" | "offline";
export type Milestone = "chain" | "evidence" | "court" | "stage";

type Ctx = {
  d: Any | null;
  evs: Ev[];
  run1: Any | null;
  run1Evs: Ev[];
  src: Source;
  live: boolean;
  /** when the page last received data (ms), for the "updated Ns ago" indicator */
  fetchedAt: number | null;
  done: Record<Milestone, boolean>;
  mark: (m: Milestone) => void;
};

const OmertaCtx = createContext<Ctx | null>(null);

async function get(url: string): Promise<Any | null> {
  try {
    const r = await fetch(url, { cache: "no-store" });
    if (!r.ok) return null;
    return unwrap(await r.json()) as Any;
  } catch {
    return null;
  }
}

export function Providers({ children }: { children: ReactNode }) {
  const [d, setD] = useState<Any | null>(null);
  const [run1, setRun1] = useState<Any | null>(null);
  const [src, setSrc] = useState<Source>("connecting");
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);
  const [done, setDone] = useState<Record<Milestone, boolean>>({ chain: false, evidence: false, court: false, stage: false });
  const mark = useCallback((m: Milestone) => setDone((x) => (x[m] ? x : { ...x, [m]: true })), []);

  useEffect(() => {
    void get("/run1-snapshot.json").then((r) => {
      if (r?.events?.length) setRun1(r);
    });
  }, []);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      const ix = indexerUrl();
      let data = ix ? await get(`${ix}/api/all`) : null;
      let s: Source = "indexer";
      if (!data?.events?.length) {
        const files = await get("/api/snapshot");
        if (files?.events?.length) {
          data = files;
          s = files.source === "indexer" ? "indexer" : files.source === "bundled" ? "bundled" : "files";
        } else {
          const bundled = await get("/demo-snapshot.json");
          if (bundled?.events?.length) {
            data = bundled;
            s = "bundled";
          } else if (!data) s = "offline";
        }
      }
      if (stop) return;
      if (data) {
        setD(data);
        setFetchedAt(Date.now());
      }
      setSrc(s);
      mark("chain");
      if (data?.events) mark("evidence");
      mark("court");
      schedule();
    };
    // Every page (court and console included) re-reads every 12 s, so new convictions and payouts
    // appear without a reload. Reads go to the indexer, which polls Tachi on its own schedule
    // (Tachi allows ~60 reads/min); a hidden tab stops polling and refreshes when shown again.
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (typeof document !== "undefined" && document.hidden) schedule();
        else void load();
      }, POLL_MS);
    };
    const onShow = () => {
      if (!document.hidden) {
        clearTimeout(timer);
        void load();
      }
    };
    document.addEventListener("visibilitychange", onShow);
    void load();
    return () => {
      stop = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [mark]);

  const evs = useMemo(() => events(d), [d]);
  const run1Evs = useMemo(() => events(run1), [run1]);
  const live = src === "indexer" && d?.chainUp !== false;
  const value = useMemo(() => ({ d, evs, run1, run1Evs, src, live, fetchedAt, done, mark }), [d, evs, run1, run1Evs, src, live, fetchedAt, done, mark]);
  return <OmertaCtx.Provider value={value}>{children}</OmertaCtx.Provider>;
}

export function useOmerta(): Ctx {
  const c = useContext(OmertaCtx);
  if (!c) throw new Error("useOmerta outside Providers");
  return c;
}
