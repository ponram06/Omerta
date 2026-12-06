#!/usr/bin/env bash
# One command for the server after the fixes-6dec merge (see HANDOVER-6dec.md).
#
#   bash scripts/server-finish.sh             # rebuild, restart, checks; sends NO transaction
#   bash scripts/server-finish.sh --yes       # ...then the live LLM run on Tachi Signet (sends txs)
#
# Steps: pull main -> install -> build -> restart -> Try It health (re-seeds standing cartels if
# none) -> relayer balances (read-only) -> [--yes] tachi:llm-run, retried while no model confesses
# -> snapshot + rebuild + restart -> summary with explorer and /verify links.
#
# Options:
#   --yes            allow the LLM run on Tachi Signet (relayers pay; deployer mints test OMT)
#   --attempts N     LLM runs to try while no model confesses (default 2)
#   --rounds N       rounds per LLM run after the pact is proposed (default 10)
#   --skip-pull      do not git pull (e.g. you just ran the merge commands)
#   --dry-run        print the commands instead of running them
# Environment:
#   RESTART_CMD      how to restart the site, the indexer and the try-it server
#                    (default: "pm2 restart all" if pm2 is installed; otherwise you are asked to do it)
#   TRYIT_STOP_CMD / TRYIT_START_CMD
#                    stop/start the try-it server around the LLM run (both send with the relayer keys).
#                    Default with pm2: the pm2 process whose name or command mentions try-it.
#   SITE_URL         default https://omerta-agentic.malaysiawest.cloudapp.azure.com
set -euo pipefail

YES=0; ATTEMPTS=2; ROUNDS=10; PULL=1; DRY=0
while [ $# -gt 0 ]; do
  case "$1" in
    --yes) YES=1 ;;
    --attempts) ATTEMPTS="$2"; shift ;;
    --rounds) ROUNDS="$2"; shift ;;
    --skip-pull) PULL=0 ;;
    --dry-run) DRY=1 ;;
    -h|--help) sed -n 2,23p "$0"; exit 0 ;;
    *) echo "unknown option $1 (see --help)"; exit 2 ;;
  esac
  shift
done
SITE_URL="${SITE_URL:-https://omerta-agentic.malaysiawest.cloudapp.azure.com}"
EXPLORER="https://signet.tachibtcscan.com"
cd "$(dirname "$0")/.."

step() { printf '\n== %s\n' "$*"; }
run() { if [ "$DRY" = 1 ]; then echo "+ $*"; else echo "+ $*"; eval "$@"; fi; }
restart() {
  if [ -n "${RESTART_CMD:-}" ]; then run "$RESTART_CMD"
  elif command -v pm2 >/dev/null 2>&1; then run "pm2 restart all"
  else echo "!! Restart the site, the indexer and the try-it server now (no RESTART_CMD, no pm2), then press Enter."; [ "$DRY" = 1 ] || read -r _
  fi
}

step "1/8 Code"
if [ "$PULL" = 1 ]; then
  branch="$(git rev-parse --abbrev-ref HEAD)"
  [ "$branch" = main ] || { echo "on branch $branch, expected main (or pass --skip-pull)"; exit 1; }
  run "git pull --ff-only"
fi
git log -1 --oneline

step "2/8 Install and build"
run "pnpm install --frozen-lockfile"
run "pnpm dashboard:build"

step "3/8 Restart services"
restart
[ "$DRY" = 1 ] || sleep 8

step "4/8 Try It health"
health() { curl -s --max-time 20 http://127.0.0.1:4401/health || echo '{}'; }
if [ "$DRY" = 0 ]; then
  H="$(health)"; echo "$H"
  cartels="$(node -e 'const j=JSON.parse(process.argv[1]||"{}");console.log(j.standingCartels??-1)' "$H")"
  if [ "$cartels" = 0 ]; then
    echo "no standing cartels: signing new ones off-chain (no transaction)"
    run "TRY_IT_NETWORK=tachi pnpm --filter @omerta/orchestrator try-it:seed"
    restart; sleep 8; health; echo
  elif [ "$cartels" = -1 ]; then
    echo "!! try-it server did not answer on 127.0.0.1:4401; check it before relying on Try It"
  fi
  node -e 'const j=JSON.parse(process.argv[1]||"{}");if(j.paused)console.log("!! Try It is paused: relayer sats are below TRY_IT_MIN_RELAYER_SATS. Top up RELAYER1/RELAYER2.")' "$H"
fi

step "5/8 Relayer balances (read-only)"
run "pnpm tachi:check"

step "6/8 Live LLM run on Tachi Signet"
RUN=data/tachi/llm-run.json
if [ "$YES" = 0 ]; then
  echo "skipped (no --yes): this step sends transactions. Re-run with --yes when the relayers are funded."
else
  if [ -z "${TRYIT_STOP_CMD:-}" ] && command -v pm2 >/dev/null 2>&1; then
    tryit="$(pm2 jlist 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const p=JSON.parse(s).find(x=>/try-?it/i.test(x.name+" "+[].concat((x.pm2_env&&(x.pm2_env.args||x.pm2_env.pm_exec_path))||[]).join(" ")));if(p)console.log(p.name)}catch{}})')"
    if [ -n "$tryit" ]; then TRYIT_STOP_CMD="pm2 stop $tryit"; TRYIT_START_CMD="pm2 start $tryit"; echo "try-it runs in pm2 as $tryit: pausing it during the run"; fi
  fi
  [ -n "${TRYIT_STOP_CMD:-}" ] && run "$TRYIT_STOP_CMD"
  n=1
  while [ "$n" -le "$ATTEMPTS" ]; do
    echo "-- attempt $n of $ATTEMPTS"
    run "pnpm --filter @omerta/orchestrator tachi:llm-run -- --yes --rounds $ROUNDS 2>&1 | tee data/tachi/llm-run-$n.log" || true
    if [ "$DRY" = 0 ] && node -e 'const j=require(process.argv[1]);process.exit(j.confession&&j.confession.decidedByLlm?0:1)' "$PWD/$RUN" 2>/dev/null; then break; fi
    n=$((n + 1))
  done
  [ -n "${TRYIT_START_CMD:-}" ] && run "$TRYIT_START_CMD"
fi

step "7/8 Snapshot and rebuild"
if [ "$YES" = 1 ] && [ "$DRY" = 0 ] && [ -f "$RUN" ]; then
  # wait until the indexer has the verdict before bundling it
  reveal="$(node -e 'const j=require(process.argv[1]);console.log((j.confession&&j.confession.revealTx||"").replace(/^0x/,""))' "$PWD/$RUN")"
  if [ -n "$reveal" ]; then
    for _ in $(seq 1 30); do grep -qi "$reveal" data/indexer/tachi.json 2>/dev/null && break; sleep 10; done
    grep -qi "$reveal" data/indexer/tachi.json 2>/dev/null || echo "!! the indexer has not picked up the verdict yet; snapshotting anyway"
  fi
fi
run "pnpm snapshot -- --network tachi"
run "pnpm dashboard:build"
restart

step "8/8 Summary"
if [ "$DRY" = 0 ] && [ -f "$RUN" ]; then
  node -e '
    const j = require(process.argv[1]); const ex = process.argv[2], site = process.argv[3];
    const tx = (h) => h ? `${ex}/tx/${h.startsWith("0x") ? h : "0x" + h}` : "-";
    console.log(`network:   ${j.network}, ${j.roundsPlayed} rounds, ${j.llmDecisions} LLM decisions, ${j.fallbackDecisions} scripted fallbacks`);
    console.log(`pact:      ${j.pact ? `${j.pact.id} ${j.pact.hash} floor ${j.pact.floor}` : "none proposed"}`);
    if (j.confession) {
      const c = j.confession;
      console.log(`confessed: ${c.by} via ${c.brain} (${c.decidedByLlm ? "an LLM decision" : "NOT an LLM decision"}) in round ${c.round}`);
      console.log(`rationale: "${c.rationale}"`);
      console.log(`commit:    ${tx(c.commitTx)}\nreveal:    ${tx(c.revealTx)}\npayout:    ${tx(c.payoutTx)}`);
      if (j.verifyPath) console.log(`verify:    ${site}${j.verifyPath}`);
    } else console.log("confessed: nobody (nothing was forced). Run again with --yes --skip-pull, or raise --rounds.");
  ' "$PWD/$RUN" "$EXPLORER" "$SITE_URL"
else
  echo "no LLM run this time. Site: $SITE_URL"
fi
