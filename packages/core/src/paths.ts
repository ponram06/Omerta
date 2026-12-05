import { existsSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Repo root: the folder holding pnpm-workspace.yaml. */
export function repoRoot(): string {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 8; i++) {
    if (existsSync(join(dir, "pnpm-workspace.yaml"))) return dir;
    dir = resolve(dir, "..");
  }
  return process.cwd();
}

/** data/<sub> under the repo root, created on demand. Holds deployments, logs, results. */
export function dataDir(...sub: string[]): string {
  const p = join(process.env.OMERTA_DATA_DIR || join(repoRoot(), "data"), ...sub);
  mkdirSync(p, { recursive: true });
  return p;
}
