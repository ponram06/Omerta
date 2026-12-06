import { test } from "node:test";
import assert from "node:assert/strict";
import { btcSignal, liveSignalWanted, resetSignalCache } from "./index.js";

test("Tachi sellers want the live signal by network, LIVE_SIGNAL overrides", () => {
  const prev = { LIVE_SIGNAL: process.env.LIVE_SIGNAL, CHAIN: process.env.CHAIN };
  try {
    process.env.CHAIN = "local";
    delete process.env.LIVE_SIGNAL;
    assert.equal(liveSignalWanted("tachi-signet"), true);
    assert.equal(liveSignalWanted("anvil-local"), false);
    process.env.LIVE_SIGNAL = "1";
    assert.equal(liveSignalWanted("anvil-local"), true);
    process.env.LIVE_SIGNAL = "0";
    assert.equal(liveSignalWanted("tachi-signet"), false);
  } finally {
    for (const [k, v] of Object.entries(prev)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
});

test("live signal comes from CoinGecko; a failure falls back to a labelled synthetic signal", async (t) => {
  const offline = await btcSignal({ live: false });
  assert.equal(offline.source, "synthetic");
  assert.equal(offline.fallbackReason, undefined);

  resetSignalCache();
  const ok = t.mock.method(globalThis, "fetch", async () => Response.json({ bitcoin: { usd: 101234, usd_24h_change: -2.345 } }));
  const live = await btcSignal({ live: true });
  assert.equal(live.source, "coingecko");
  assert.equal(live.priceUsd, 101234);
  assert.equal(live.change24hPct, -2.35);
  assert.equal(live.volatilityBand, "medium");
  ok.mock.restore();

  resetSignalCache();
  const fetchMock = t.mock.method(globalThis, "fetch", async () => new Response("rate limited", { status: 429 }));
  const failed = await btcSignal({ live: true });
  assert.equal(failed.source, "synthetic");
  assert.match(failed.fallbackReason ?? "", /HTTP 429/);
  // backs off instead of hammering the API
  const again = await btcSignal({ live: true });
  assert.equal(again.source, "synthetic");
  assert.equal(fetchMock.mock.callCount(), 1);
});
