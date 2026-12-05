"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useOmerta } from "../providers";

export const PAGES = [
  { href: "/", label: "Overview" },
  { href: "/dashboard", label: "Console" },
  { href: "/court", label: "Court" },
  { href: "/verify", label: "Verify" },
  { href: "/agents", label: "Agents" },
  { href: "/experiment", label: "Experiment" },
  { href: "/protocol", label: "Protocol" },
];

const SRC_LABEL = {
  connecting: "CONNECTING",
  indexer: "LIVE SIGNET",
  files: "CACHED RUN",
  bundled: "5 DEC SNAPSHOT",
  offline: "OFFLINE",
} as const;

export function Nav() {
  const path = usePathname();
  const { d, src, live } = useOmerta();
  const [open, setOpen] = useState(false);
  const demo = d?.demo;
  const here = PAGES.find((p) => p.href === path)?.label ?? "";
  return (
    <header className="nav">
      <button className="nav-menu" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span />
        <span />
        <span />
      </button>
      <Link href="/" className="nav-brand" onClick={() => setOpen(false)}>
        OMERTÀ
      </Link>
      <div className="nav-chips">
        <span className={`chip ${live ? "chip-acid" : "chip-ghost"}`} title={`data source: ${src}`}>
          <i className="dot" />
          {SRC_LABEL[src]}
          {d?.lastBlock ? <span className="mono">#{String(d.lastBlock)}</span> : null}
        </span>
        {demo && (
          <span className={`chip ${demo.ok ? "chip-mint" : "chip-red"}`} title={`demo finished ${demo.finishedAt}`}>
            {demo.ok ? "✓ VERIFIED" : "✕ FAILED"} <span className="mono">{demo.passed}/{demo.total}</span>
          </span>
        )}
      </div>
      <nav className={`nav-links ${open ? "open" : ""}`}>
        {PAGES.map((p) => (
          <Link key={p.href} href={p.href} className={path === p.href ? "on" : ""} onClick={() => setOpen(false)}>
            {p.label}
          </Link>
        ))}
      </nav>
      <div className="nav-crumbs">
        <span>{String(d?.network ?? "signet").toUpperCase()}</span>
        <i>›</i>
        <span>LENIENCY</span>
        <i>›</i>
        <b>{here.toUpperCase() || "OMERTÀ"}</b>
      </div>
      <Link href="/dashboard" className="nav-cta">
        Open console
      </Link>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="foot">
      <div className="foot-brand">
        <div className="foot-word">OMERTÀ</div>
        <p>Anonymous leniency for AI agent cartels, enforced on Bitcoin Signet through Tachi. Built for ETHGlobal Agentic Markets.</p>
      </div>
      <div className="foot-cols">
        <div>
          <h4>Product</h4>
          {PAGES.map((p) => (
            <Link key={p.href} href={p.href}>
              {p.label}
            </Link>
          ))}
        </div>
        <div>
          <h4>Run it</h4>
          <code>pnpm demo</code>
          <code>pnpm experiment</code>
          <code>pnpm dashboard</code>
        </div>
        <div>
          <h4>Honesty</h4>
          <span>Testnet only. OMT test token.</span>
          <span>Experiment agents are scripted unless run with --llm.</span>
          <span>CartelPact is red-team harness code.</span>
        </div>
      </div>
      <div className="foot-base mono">
        <span>© 2026 Omertà team</span>
        <span>EVERY CARTEL SWEARS SILENCE. OURS CAN&apos;T KEEP IT.</span>
      </div>
    </footer>
  );
}
