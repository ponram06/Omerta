"use client";
// Intro: "Declassification". A sealed case file. Each line of the confession is redacted; a line's
// bars lift only when its real loading milestone completes (chain reached, evidence indexed,
// court state read, 3D stage rendered). A commitment hash scrambles until the file is fully
// declassified, then resolves into the wordmark; a stamp lands; the page opens like blinds
// from the centre outward. No percentage, no progress bar.
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { type Milestone, useOmerta } from "../providers";

const LINES: { m: Milestone; words: string[]; tag: string; ok: string }[] = [
  { m: "chain", words: ["THREE", "AGENTS", "SIGNED", "A", "PACT."], tag: "CHAIN", ok: "REACHED" },
  { m: "evidence", words: ["ONE", "OF", "THEM", "TALKED."], tag: "EVIDENCE", ok: "INDEXED" },
  { m: "court", words: ["ALL", "THREE", "WERE", "CONVICTED."], tag: "COURT", ok: "IN SESSION" },
  { m: "stage", words: ["NOBODY", "KNOWS", "WHO."], tag: "STAGE", ok: "RENDERED" },
];
const HEX = "0123456789abcdef";
const WORD = "OMERTÀ";
const SLATS = 12;

type Phase = "reading" | "resolving" | "stamped" | "exit" | "gone";

export function Loader() {
  const { done, mark } = useOmerta();
  const path = usePathname();
  const [lifted, setLifted] = useState(0);
  const [phase, setPhase] = useState<Phase>("reading");
  const [hash, setHash] = useState("0x" + "0".repeat(40));
  const [word, setWord] = useState("······");
  const started = useRef(Date.now());
  const lastLift = useRef(0);
  // reduced motion, or a repeat visit in this session: play the short version
  const reduce = useMemo(() => {
    if (typeof window === "undefined") return false;
    let seen = false;
    try {
      seen = sessionStorage.getItem("omerta-declassified") === "1";
    } catch {}
    return seen || !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem("omerta-declassified", "1");
    } catch {}
  }, []);

  // any key or click skips straight to the exit
  useEffect(() => {
    if (phase === "exit" || phase === "gone") return;
    const skip = () => setPhase("exit");
    window.addEventListener("keydown", skip);
    window.addEventListener("pointerdown", skip);
    return () => {
      window.removeEventListener("keydown", skip);
      window.removeEventListener("pointerdown", skip);
    };
  }, [phase]);

  // pages without a 3D stage don't wait for one; never wait more than 4.5 s for anything
  useEffect(() => {
    if (path !== "/" && path !== "/dashboard") mark("stage");
    const t = setTimeout(() => (["chain", "evidence", "court", "stage"] as Milestone[]).forEach(mark), 4500);
    return () => clearTimeout(t);
  }, [path, mark]);

  // lift one line at a time, in order, when its milestone is done
  useEffect(() => {
    if (phase !== "reading") return;
    const gap = reduce ? 80 : 440;
    const t = setInterval(() => {
      setLifted((n) => {
        if (n >= LINES.length) return n;
        const line = LINES[n]!;
        const now = Date.now();
        if (!done[line.m] || now - lastLift.current < gap || now - started.current < (reduce ? 0 : 500)) return n;
        lastLift.current = now;
        return n + 1;
      });
    }, 60);
    return () => clearInterval(t);
  }, [done, phase, reduce]);

  // the commitment hash scrambles while the file is sealed
  useEffect(() => {
    if (phase !== "reading") return;
    const t = setInterval(() => {
      let s = "0x";
      for (let i = 0; i < 40; i++) s += HEX[(Math.random() * 16) | 0];
      setHash(s);
    }, 55);
    return () => clearInterval(t);
  }, [phase]);

  // fully declassified: resolve the wordmark letter by letter, stamp, open
  useEffect(() => {
    if (lifted < LINES.length || phase !== "reading") return;
    const wait = setTimeout(() => setPhase("resolving"), reduce ? 50 : 450);
    return () => clearTimeout(wait);
  }, [lifted, phase, reduce]);

  useEffect(() => {
    if (phase !== "resolving") return;
    const t0 = Date.now();
    const dur = reduce ? 100 : 900;
    const t = setInterval(() => {
      const k = (Date.now() - t0) / dur;
      let s = "";
      for (let i = 0; i < WORD.length; i++) s += k > (i + 1) / (WORD.length + 1) ? WORD[i] : HEX[(Math.random() * 16) | 0]!.toUpperCase();
      setWord(s);
      if (k >= 1) {
        clearInterval(t);
        setWord(WORD);
        setPhase("stamped");
      }
    }, 40);
    return () => clearInterval(t);
  }, [phase, reduce]);

  useEffect(() => {
    if (phase === "stamped") {
      const t = setTimeout(() => setPhase("exit"), reduce ? 100 : 700);
      return () => clearTimeout(t);
    }
    if (phase === "exit") {
      const t = setTimeout(() => setPhase("gone"), reduce ? 100 : 1000);
      return () => clearTimeout(t);
    }
  }, [phase, reduce]);

  useEffect(() => {
    document.documentElement.style.overflow = phase === "gone" ? "" : "hidden";
  }, [phase]);

  if (phase === "gone") return null;
  return (
    <div className={`loader phase-${phase}`} role="status" aria-live="polite" aria-label="Loading Omertà">
      <div className="slats" aria-hidden>
        {Array.from({ length: SLATS }, (_, i) => {
          const fromCenter = Math.abs(i - (SLATS - 1) / 2);
          return <div key={i} className={`slat ${i % 2 ? "up" : "down"}`} style={{ transitionDelay: `${fromCenter * 55}ms` }} />;
        })}
      </div>

      <div className="loader-inner">
        <header className="loader-top mono">
          <span>CASE FILE · OMERTÀ / LENIENCY PROGRAM</span>
          <span>BITCOIN SIGNET · TACHI</span>
        </header>

        <div className="file">
          <div className="file-head mono">
            <span>EXHIBIT A — SIGNED PACT</span>
            <span className={`seal ${lifted >= LINES.length ? "open" : ""}`}>{lifted >= LINES.length ? "UNSEALED" : "SEALED"}</span>
          </div>
          {LINES.map((l, i) => (
            <div key={l.m} className={`fline ${i < lifted ? "lifted" : ""}`}>
              <p>
                {l.words.map((w, j) => (
                  <span key={j} className="redact" style={{ transitionDelay: `${j * 70}ms` }}>
                    {w}
                  </span>
                ))}
              </p>
              <span className="ftag mono">
                <i />
                {l.tag} <b>{i < lifted ? l.ok : done[l.m] ? "QUEUED" : "PENDING"}</b>
              </span>
            </div>
          ))}
        </div>

        <div className="commit mono">
          <span className="label">COMMITMENT</span>
          <span className={`hash ${phase !== "reading" ? "fade" : ""}`}>{hash}</span>
        </div>

        <div className={`wordmark ${phase !== "reading" ? "show" : ""}`}>
          <span>{phase === "reading" ? "" : word}</span>
          <div className={`stamp ${phase === "stamped" || phase === "exit" ? "landed" : ""}`}>DECLASSIFIED</div>
        </div>

        <footer className="loader-foot mono">
          <span>COMMIT → REVEAL VIA 2 RELAYERS → FIRST VALID REVEAL WINS</span>
          <span className="skip">PRESS ANY KEY TO SKIP</span>
          <span>THE REPORTER IS NEVER NAMED</span>
        </footer>
      </div>
    </div>
  );
}
