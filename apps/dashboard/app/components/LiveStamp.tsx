"use client";
// "Updated Ns ago" for pages that refresh on their own (court, console).
import { useEffect, useState } from "react";
import { POLL_MS, useOmerta } from "../providers";

const SOURCE: Record<string, string> = {
  indexer: "live indexer",
  files: "local data files",
  bundled: "bundled snapshot",
  offline: "offline",
  connecting: "connecting",
};

export function LiveStamp() {
  const { src, fetchedAt, d } = useOmerta();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const ago = fetchedAt ? Math.max(0, Math.round((now - fetchedAt) / 1000)) : null;
  const net = d?.network === "tachi" ? "Tachi Signet" : d?.network ? "local chain" : "";
  return (
    <span className="live-stamp mono" aria-live="polite">
      <i className={`dot ${src === "indexer" && d?.chainUp !== false ? "" : "dot-off"}`} /> {SOURCE[src] ?? src}
      {net ? ` · ${net}` : ""}
      {ago !== null ? ` · updated ${ago}s ago` : ""} · refreshes every {POLL_MS / 1000} s
    </span>
  );
}
