# Step 6: put the website on Vercel

**Goal:** a public, non-localhost link to the Omertà website, showing the latest run (Tachi if step 3 worked, otherwise the local run, labelled).

**Time:** about 30 minutes. **Needs:** step 1 (the GitHub repo) and a free Vercel account (https://vercel.com, sign in with GitHub).

---

## What the website is

`apps/dashboard` is a Next.js site with six pages:

| Page | What it shows |
|---|---|
| `/` | Landing page: 3D hero that replays the story, then the problem, protocol, anatomy of a confession, an interactive "does confessing pay?" calculator, measured results, red-team checks, architecture, why Bitcoin, honest limits, FAQ |
| `/dashboard` | Console: transaction journal, 3D stage (glass bond pillars, pact core, dual-relayer rails, payout vial) driven by chain events, a block-by-block replay scrubber, economics panel |
| `/court` | Every pact the court judged: members, proceedings, verdict, payout, refunds, and one receipt followed from purchase to refund |
| `/agents` | Sellers (price history), buyer treasuries, the signed back room, every agent decision with its rationale |
| `/experiment` | The four arms, seeded vs organic, every run |
| `/protocol` | Every parameter, the contracts and facet chains, gas, run commands, glossary |

**Where it gets data, in order:**

1. A live indexer, but only when `NEXT_PUBLIC_INDEXER_URL` is set, or when the site runs on your own machine.
2. `/api/snapshot`, which reads the repo's `data/` files (works locally only).
3. The **bundled snapshot** `apps/dashboard/public/demo-snapshot.json`. This is what Vercel shows.

So before deploying, refresh the bundled snapshot with the run you want judges to see.

## A. Refresh the bundled snapshot

After the Tachi live run (step 3), with `data/indexer/tachi.json` present:

```
pnpm snapshot -- --network tachi
```

Or, if Tachi didn't work, from the latest local demo:

```
pnpm demo
pnpm snapshot
```

It prints, for example, `wrote .../demo-snapshot.json: network tachi, 212 events, 140 decisions, 9 back-room messages`. The file holds public chain data and agent rationales only, no keys.

**Experiment results on the site** come from `data/experiments/results.json`. If you ran the LLM experiment (step 4), decide which set to show: the mock set, labelled "mock" (the honest note on the site says so), or the LLM set. If you show the LLM set, also update the honest note in `apps/dashboard/app/page.tsx` (section "05 Measured") and `app/experiment/page.tsx` so they say what was actually run.

Check locally:

```
pnpm dashboard:build
pnpm --filter @omerta/dashboard start      # http://localhost:3000
```

Then commit:

```
git add apps/dashboard/public/demo-snapshot.json
git commit -m "Website: bundle the Tachi run snapshot"
git push
```

## B. Deploy (Vercel website)

1. Go to https://vercel.com/new and **import** the `omerta` GitHub repository.
2. **Root Directory:** click *Edit* and choose `apps/dashboard`. This matters: the repo root isn't the website.
3. Framework preset: **Next.js** (detected automatically). Leave the build and output settings at their defaults.
4. Environment variables: **none needed.** Only set `NEXT_PUBLIC_INDEXER_URL` if you host the indexer publicly (section D).
5. Click **Deploy** and wait 1-3 minutes.
6. The project gets a URL such as `omerta-<something>.vercel.app`. In *Settings > Domains*, rename it to something clean such as `omerta-leniency.vercel.app`, if free.

**If the build fails** with an install error, open *Settings > General* and check:
- Node.js version: 20 or newer.
- Install command: leave empty (Vercel detects pnpm from `pnpm-lock.yaml`). If it doesn't, set it to `pnpm install`.

**Alternative: Vercel CLI**

```
npm i -g vercel
cd apps/dashboard
vercel            # first time: link or create the project, accept the defaults
vercel --prod
```

## C. Check the live site (logged out, on another device if possible)

- [ ] The loading screen plays, then the landing page appears. Any key or click skips the loader.
- [ ] The source chip in the top bar shows **CACHED RUN** (the bundled snapshot), and the verified chip shows the demo checks.
- [ ] `/dashboard` shows the 3D stage, the journal and the charts. Drag the scrubber, then try `/dashboard?block=<n>` with a block from the run.
- [ ] `/court` shows the case with all members convicted.
- [ ] `/protocol` lists the contract addresses. **On a Tachi snapshot these are the Signet addresses.** Check one against the explorer.
- [ ] The browser console (F12) shows no red errors.
- [ ] Open it on a phone. Layouts collapse to one column; this was never checked by hand, so fix anything badly broken.
- [ ] Without a graphics card, or with WebGL off, the 3D stage falls back to a CSS version. That's expected.

## D. Optional: live data from a public indexer

Only if you want the hosted site to update live during judging:

1. Run the indexer (`pnpm --filter @omerta/indexer start` with `CHAIN=tachi`).
2. Expose port 4400 over HTTPS with a tunnel, for example `cloudflared tunnel --url http://localhost:4400` (Cloudflare) or `ngrok http 4400`.
3. In Vercel, set `NEXT_PUBLIC_INDEXER_URL=https://<your-tunnel-host>` and redeploy.

This needs your machine to stay online. **The bundled snapshot is enough for judging**; skip this if time is short.

---

## Done when

- [ ] The live URL opens while logged out and shows the run you intended (Tachi or local, labelled).
- [ ] Every page in the table above loads.
- [ ] The URL is saved for the README (step 8) and the submission form.
