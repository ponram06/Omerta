# Step 1: publish the code on GitHub

**Goal:** a public GitHub repo named `omerta`, with an honest commit history, no secrets, and every later change committed as you go.

**Time:** about 1 hour. **Needs:** a GitHub account, Git, and (optionally) the GitHub CLI `gh`.

---

## Why this step exists

ETHGlobal requires a public repo and says: *"Commit often, with small commits. A huge single commit or a missing history can disqualify."*

The project was built **without version control**. The owner chose that, and the original folder still has no Git. So the history has to start now. The honest way to do that:

1. Import the existing work as a handful of **logical commits** (contracts, tests, core library, apps, website, docs), each with a true description.
2. Say plainly in the README that early development happened without Git.
3. Commit **every** change from now on (Tachi fixes, LLM results, README edits). Those are real, timestamped commits made during the hackathon.
4. Ask ETHGlobal in their Discord whether this is acceptable. Do it early, so there is time to react.

> **Never fake commit dates** (`GIT_AUTHOR_DATE`, `GIT_COMMITTER_DATE`, `--date`). Back-dating a history to look incremental is misrepresentation, and it is easy to detect: GitHub shows push times. A short, honest history plus a disclosure is far safer than a fake one.

---

## A. Prepare a clean working copy

Do this in a **new folder**, not in the original. That keeps the owner's no-Git folder untouched, and the new folder becomes the working copy from now on.

1. In the original folder, build a fresh zip (it already leaves out `.env`, `node_modules`, build output and `data/`):
   ```
   pnpm zip
   ```
   Output: `dist/omerta-handover.zip`.
2. Unzip it into a new folder, for example `omerta-repo`.
3. Copy your `.env` across by hand if you have one. It stays **local only**; step B makes Git ignore it.
4. Check the copy works:
   ```
   pnpm install
   pnpm test:contracts
   pnpm demo
   ```
   **From now on, work only in this folder.**

## B. Add a `.gitignore`

Create `.gitignore` in the repo root with exactly this content:

```gitignore
# secrets: never commit
.env
.env.*
!.env.example
keys-public.txt

# dependencies and build output
node_modules/
.next/
dist/
contracts/out/
contracts/cache/
contracts/broadcast/
*.tsbuildinfo

# run data: ignored except the evidence the README cites
data/*
!data/experiments/
!data/demo/
!data/deployments/
data/deployments/local.json
!data/tachi/

# OS and editor
.DS_Store
Thumbs.db
.vscode/
.idea/
```

- `data/experiments/` (results tables), `data/demo/report.json`, `data/deployments/tachi.json` (contract addresses) and `data/tachi/logs.jsonl` (Tachi receipts) are public chain data. Committing them lets judges check every claim.
- `contracts/lib/` (OpenZeppelin, forge-std) **is** committed as plain files. The project installs them with `forge install --no-git`, so there are no submodules.

## C. Install Git and create the repo

1. Install Git: https://git-scm.com/downloads (on Windows, keep the defaults).
2. Optional but easier: install the GitHub CLI (https://cli.github.com), then run `gh auth login`.
3. Set your name and email for this repo. Use the identity you want shown publicly; GitHub offers a private `noreply` email under Settings > Emails.
   ```
   git init -b main
   git config user.name "Your Name"
   git config user.email "you@users.noreply.github.com"
   ```

## D. Make sure nothing secret goes in

Run these **before the first commit**:

```
git status --ignored            # .env must be listed under "Ignored files", never under "Untracked"
git add -A --dry-run | grep -i "\.env"     # must print only .env.example
```

On PowerShell, use `git add -A --dry-run | Select-String ".env"` instead of `grep`.

Then search for private keys and API keys:

```
git grep -nE "PRIVATE_KEY=0x[0-9a-fA-F]{64}" -- . ":!*.example"
git grep -nE "(AIza[0-9A-Za-z_-]{30,}|gsk_[0-9A-Za-z]{20,}|sk-or-[0-9A-Za-z-]{20,})"
```

Both must print nothing. (`git grep` only searches tracked files, so run it after `git add -A` and before `git commit`.)

**Expected and fine:** `packages/core/src/network.ts` contains Anvil's well-known **public test keys** (for example `0xac0974...ff80`). They come with every Foundry install and hold no value. If GitHub's secret scanning flags them, mark the alert as "used in tests".

## E. Import the existing work as logical commits

Stage and commit in this order. Each `git add` takes a path; check `git status` between commits.

```
git add .gitignore package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json .env.example
git commit -m "Workspace: pnpm monorepo, TypeScript config, env template"

git add docs/planning docs/reports
git commit -m "Design: planning docs and project report v2.2 (written before and during the hackathon)"

git add contracts/foundry.toml contracts/lib contracts/README.md
git commit -m "Contracts: Foundry setup with OpenZeppelin 5.1 and forge-std (vendored)"

git add contracts/src
git commit -m "Contracts: market, court, bond, registry, treasury, forwarder, red-team cartel harness (facet chains under Tachi's 1M gas cap)"

git add contracts/test contracts/script
git commit -m "Contracts: 81 Foundry tests incl. gas caps and red-team drills"

git add packages
git commit -m "Core library: EIP-712 types, chain adapters (Anvil, Tachi), keys, median, Merkle"

git add apps/relayer apps/backroom apps/seller apps/buyer apps/indexer
git commit -m "Agents and services: relayers, signed back room, x402 sellers, buyer treasuries, indexer"

git add apps/orchestrator scripts
git commit -m "Orchestration: local demo (38 checks), four-arm experiment, Tachi keys/check/deploy/demo scripts"

git add apps/dashboard
git commit -m "Website: landing page, console with 3D replay, court, agents, experiment and protocol pages"

git add -A
git commit -m "Docs: README, SETUP, AI usage disclosure, numbered docs, next-steps handover"
```

- If a path does not exist in your copy, drop it from that `git add` (check with `ls`).
- The last `git add -A` picks up anything left. Check `git status` shows a clean tree afterwards.

## F. Create the GitHub repo and push

With the GitHub CLI:

```
gh repo create omerta --public --source . --remote origin --push \
  --description "Anonymous leniency for AI agent cartels, enforced on Bitcoin Signet through Tachi"
```

Or without it:

1. On github.com, click **New repository**. Name it `omerta`, set it to **Public**, and do **not** add a README, licence or .gitignore (the repo must start empty).
2. Then:
   ```
   git remote add origin https://github.com/<your-user>/omerta.git
   git push -u origin main
   ```

If the name `omerta` is taken on your account, use `omerta-leniency`, and update the links in the README.

## G. Add the disclosure to the README

Add this under a "Team and AI usage" heading in `README.md` (edit the wording to match the facts), then commit and push it:

```markdown
### Development history
Omertà was built during ETHGlobal Agentic Markets (3-6 Dec 2026). The first part of the build
ran without version control; the first commits in this repo import that work in logical parts
(contracts, tests, core, apps, website, docs). Every change after that is committed as it happened.
Planning documents written before kickoff are in `docs/planning/` and are disclosed as such.
AI usage is disclosed in [AI_USAGE.md](AI_USAGE.md).
```

## H. Ask ETHGlobal

In the ETHGlobal Agentic Markets Discord, in the help or support channel, ask two short questions:

1. "Our early work wasn't under Git; we imported it in logical commits and disclosed it in the README. Is that acceptable?"
2. "We have planning documents written before kickoff (in `docs/planning/`). Do they count as prior designs under the From Scratch rule?"

Save the answers. If they say no, follow their instructions.

## I. From now on: commit as you go

After every meaningful change in the later steps, commit and push:

```
git add -A
git status                      # check .env is NOT listed
git commit -m "Tachi: fix <what> found on first deploy"
git push
```

Good commit points: each Tachi adapter fix, the Tachi deployment record (`data/deployments/tachi.json`), the LLM run results, review fixes, the refreshed website snapshot, and every README update.

---

## Done when

- [ ] `https://github.com/<you>/omerta` is public and loads while logged out.
- [ ] `.env` is not in the repo (search the repo on GitHub for `PRIVATE_KEY=0x`: no hits except `.env.example`).
- [ ] The history shows several logical commits, plus the disclosure commit.
- [ ] The question to ETHGlobal is posted.
