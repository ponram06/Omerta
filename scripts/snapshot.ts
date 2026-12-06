// pnpm snapshot [-- --network tachi]
// Bundles the latest run into apps/dashboard/public/demo-snapshot.json, so a static deploy
// (Vercel) shows it with no chain or indexer running. Reads only files in data/ (the same
// ones the indexer and /api/snapshot serve). Contains public chain data only: no keys.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { courtFinality } from "../apps/indexer/src/index.js";

const root = join(import.meta.dirname, "..");
const data = join(root, "data");
const i = process.argv.indexOf("--network");
const net = i > 0 ? process.argv[i + 1]! : "local";

const json = (p: string) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null);
const jsonl = (p: string) =>
  existsSync(p)
    ? readFileSync(p, "utf8")
        .split("\n")
        .filter(Boolean)
        .flatMap((l) => {
          try {
            return [JSON.parse(l)];
          } catch {
            return [];
          }
        })
    : [];

const snap = json(join(data, "indexer", `${net}.json`));
if (!snap) {
  console.error(`No indexer cache at data/indexer/${net}.json. Run the indexer (or pnpm demo) for "${net}" first.`);
  process.exit(1);
}
const file = join(root, "apps", "dashboard", "public", "demo-snapshot.json");
// tables this machine has no file for keep their bundled values instead of going blank
const prev = json(file) ?? {};
const out = {
  ...snap,
  source: "bundled",
  anchors: net === "tachi" ? await courtFinality(snap.events, snap.anchors) : undefined,
  decisions: jsonl(join(data, "agents", `${net}-decisions.jsonl`)).slice(-500),
  backroom: jsonl(join(data, "backroom", `${net}.jsonl`)).slice(-300),
  llmExperiments: json(join(data, "experiments", "llm-results.json")) ?? prev.llmExperiments ?? null,
  experiments: json(join(data, "experiments", "results.json")) ?? prev.experiments ?? null,
  demo: json(net === "tachi" ? join(data, "tachi", "live-demo.json") : join(data, "demo", "report.json")) ?? prev.demo ?? null,
  // the latest tachi:llm-run summary (who confessed, with which model, and the tx hashes)
  llmRun: json(join(data, net, "llm-run.json")) ?? (prev.network === snap.network ? prev.llmRun : null) ?? null,
};
writeFileSync(file, JSON.stringify(out));
console.log(`wrote ${file}: network ${net}, ${(snap.events ?? []).length} events, ${out.decisions.length} decisions, ${out.backroom.length} back-room messages`);
