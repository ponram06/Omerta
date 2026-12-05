// Starts a local Anvil node (cross-platform: plain child_process, no shell scripts).
import { type ChildProcess, spawn } from "node:child_process";

export interface AnvilHandle {
  rpcUrl: string;
  spawned: boolean;
  stop(): Promise<void>;
}

async function rpcUp(url: string): Promise<boolean> {
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }),
      signal: AbortSignal.timeout(1500),
    });
    return r.ok;
  } catch {
    return false;
  }
}

/**
 * Use the node at `port` if one is running (unless `fresh`), otherwise spawn `anvil`.
 * With `fresh`, an already-running node on that port is an error (pick another port).
 */
export async function ensureAnvil(opts: { port?: number; fresh?: boolean; quiet?: boolean } = {}): Promise<AnvilHandle> {
  const port = opts.port ?? 8545;
  const rpcUrl = `http://127.0.0.1:${port}`;
  if (await rpcUp(rpcUrl)) {
    if (opts.fresh) throw new Error(`something is already listening on ${rpcUrl}; stop it or use another port`);
    return { rpcUrl, spawned: false, stop: async () => {} };
  }
  let child: ChildProcess;
  try {
    child = spawn("anvil", ["--port", String(port), "--chain-id", "31337", "--silent"], {
      stdio: opts.quiet === false ? "inherit" : "ignore",
    });
  } catch (e) {
    throw new Error(`could not start anvil (is Foundry installed and on PATH?): ${String(e)}`);
  }
  let exited = false;
  child.on("exit", () => (exited = true));
  for (let i = 0; i < 100; i++) {
    if (exited) throw new Error("anvil exited at startup (is Foundry installed and on PATH?)");
    if (await rpcUp(rpcUrl)) break;
    await new Promise((r) => setTimeout(r, 150));
    if (i === 99) throw new Error("anvil did not start within 15s");
  }
  const stop = async () => {
    if (exited) return;
    child.kill();
    for (let i = 0; i < 40 && (await rpcUp(rpcUrl)); i++) await new Promise((r) => setTimeout(r, 100));
  };
  return { rpcUrl, spawned: true, stop };
}
