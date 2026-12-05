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

export type Source = "connecting" | "indexer" | "files" | "bundled" | "offline";
export type Milestone = "chain" | "evidence" | "court" | "stage";

type Ctx = {
  d: Any | null;
  evs: Ev[];
  run1: Any | null;
  run1Evs: Ev[];
  src: Source;
  live: boolean;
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
      if (data) setD(data);
      setSrc(s);
      mark("chain");
      if (data?.events) mark("evidence");
      mark("court");
      timer = setTimeout(load, s === "indexer" ? 3000 : 15000);
    };
    void load();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [mark]);

  const evs = useMemo(() => events(d), [d]);
  const run1Evs = useMemo(() => events(run1), [run1]);
  const live = src === "indexer" && d?.chainUp !== false;
  const value = useMemo(() => ({ d, evs, run1, run1Evs, src, live, done, mark }), [d, evs, run1, run1Evs, src, live, done, mark]);
  return <OmertaCtx.Provider value={value}>{children}</OmertaCtx.Provider>;
}

export function useOmerta(): Ctx {
  const c = useContext(OmertaCtx);
  if (!c) throw new Error("useOmerta outside Providers");
  return c;
}
