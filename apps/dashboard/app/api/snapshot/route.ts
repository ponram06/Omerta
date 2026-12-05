// Fallback when the indexer isn't running: serve the files the indexer, demo and experiment
// runner leave in <repo>/data (works locally; on Vercel set NEXT_PUBLIC_INDEXER_URL instead).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const dynamic = "force-dynamic";

const dataDir = join(process.cwd(), "..", "..", "data");
const json = (p: string) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null);
const jsonl = (p: string) =>
  existsSync(p)
    ? readFileSync(p, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((l) => {
          try {
            return JSON.parse(l);
          } catch {
            return null;
          }
        })
        .filter(Boolean)
    : [];

export async function GET() {
  const net = process.env.OMERTA_NETWORK ?? "local";
  const snap = json(join(dataDir, "indexer", `${net}.json`)) ?? {};
  return Response.json({
    ...snap,
    source: "files",
    decisions: jsonl(join(dataDir, "agents", `${net}-decisions.jsonl`)).slice(-500),
    backroom: jsonl(join(dataDir, "backroom", `${net}.jsonl`)).slice(-500),
    llmExperiments: json(join(dataDir, "experiments", "llm-results.json")),
    experiments: json(join(dataDir, "experiments", "results.json")),
    demo: json(net === "tachi" ? join(dataDir, "tachi", "live-demo.json") : join(dataDir, "demo", "report.json")),
  });
}
