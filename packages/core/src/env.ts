import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { repoRoot } from "./paths.js";

let loaded = false;

/** Loads <repo>/.env into process.env (existing variables win). Never logs values. */
export function loadEnv(): void {
  if (loaded) return;
  loaded = true;
  const p = join(repoRoot(), ".env");
  if (!existsSync(p)) return;
  for (const raw of readFileSync(p, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (!val.startsWith('"') && !val.startsWith("'")) {
      const hash = val.search(/\s#/);
      if (hash >= 0) val = val.slice(0, hash).trim();
    } else {
      val = val.slice(1, val.lastIndexOf(val[0]!) > 0 ? val.lastIndexOf(val[0]!) : undefined);
    }
    if (process.env[key] === undefined || process.env[key] === "") process.env[key] = val;
  }
}

export function env(key: string, fallback = ""): string {
  loadEnv();
  const v = process.env[key];
  return v === undefined || v === "" ? fallback : v;
}

/** True when a key is set (without exposing it). */
export function hasEnv(key: string): boolean {
  return env(key) !== "";
}
