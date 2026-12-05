# Step 7: record the video

**Goal:** a 3-4 minute video in your own voice that shows the whole story on the real system, uploaded and accepted by ETHGlobal.

**Time:** 2-3 hours (setup, two or three takes, upload). **Needs:** steps 3 and 6, ideally step 4.

The full script with voice lines is `docs/10-video-script.md`. This page adds **what to show for each beat on the current website**, the rules, and a recording checklist.

---

## ETHGlobal video rules (a rejected video means a rejected entry)

- **2 to 4 minutes.** Aim for 3:40.
- **At least 720p** (record at 1920×1080).
- **Your own voice.** No text-to-speech, no AI voiceover, no music with captions instead of talking.
- **No speed-up**, no phone recording (record the screen).
- **Intro under 20 seconds**, at most **4 bullets per slide**.

## Setup

1. **Data:** the website must show the run you'll talk about.
   - For a live local run: `pnpm demo -- --keep` in one terminal (the indexer stays live), and `pnpm dashboard` in another.
   - For the Tachi run: the indexer running with `CHAIN=tachi`, plus `pnpm dashboard`.
   - Or use the deployed Vercel site (bundled snapshot); it looks the same.
2. Open these tabs: the website (`/`, `/dashboard`, `/agents`, `/court`, `/experiment`), the demo terminal output (`data/demo/` or the saved `demo-output.txt`), the Tachi explorer pages for the court and market contracts, and `data/experiments/results.md`.
3. Browser at 100% zoom, full screen, bookmarks bar hidden, notifications off (Windows: Focus Assist on).
4. Recorder: OBS Studio (free, https://obsproject.com) at 1920×1080, 30 fps, with a headset microphone. Or the Windows Snipping Tool's screen recorder, or QuickTime on macOS.
5. **Replay any block:** the console takes `?block=N`. The scrubber's diamond ticks mark the key moments: pact formed, enforcement, commitment, conviction, payout, refund. Find their block numbers in the `/court` proceedings (`#121`, `#133`, ...), then load `/dashboard?block=<n>` for each beat so every shot is ready in one click.

## Beat-by-beat: what to show

Voice lines are in `docs/10-video-script.md`; say them in your own words. "Local" means `pnpm demo` on the local chain; say so on screen whenever a beat isn't from Tachi.

| Time | Beat | Show on screen |
|---|---|---|
| 0:00-0:15 | Hook | Landing page `/` hero: the 3D scene replays the story by itself. Title visible. |
| 0:15-0:40 | Agents and x402 | `/agents`: the three sellers, one per model vendor, with price lines. Then the demo terminal line where a buyer gets HTTP 402, pays through its treasury and receives the signal. Then a Tachi explorer link for a `Sold` transaction. |
| 0:40-0:55 | Guarded purchases | `/dashboard` journal, "x402 receipts" tab: ALLOWED rows and the red **OVERCAP** rejection. (`/agents` buyer card: "Rejections are events, not reverts".) |
| 0:55-1:20 | The pact | `/agents` back room: the `pact-proposal` and two `pact-signature` messages. Decisions list: the proposer's rationale. `/dashboard?block=<pact block>`: the Klein-blue core locks, tags read IN PACT. |
| 1:20-1:35 | Enforcement | `/court` proceedings: "The cartel punished … deposit taken" (`PactEnforced`). Local, unless step 3 G added it on Tachi. |
| 1:35-2:10 | The confession | Demo terminal, section 5: the fresh key commits through relayer A, and the reveal goes to both relayers. `/dashboard?block=<conviction block>`: the chartreuse rails light up, the core breaks, **all three pillars turn red: CONVICTED**. `/court`: three identical CONVICTED pills. **Tachi explorer:** the `PactConvicted` transaction. |
| 2:10-2:30 | Private payout and revenge | `/dashboard?block=<payout block>`: the payout vial fills ("PULLED"). `/court`: "Reporter share … credited to a fresh address" and "The revenge clause fired and burned every member's deposit equally" (local). |
| 2:30-2:50 | One receipt | `/court` bottom: the **ONE RECEIPT** card: buyer, seller, paid, reference, refunded. Mention the wash-refund drill (a cartel-funded buyer gets nothing). |
| 2:50-3:05 | Silent cartels | Demo terminal, section 8: two hot rounds trip the alarm; the treasury REJECTS (AlarmShield) above-band quotes and still ALLOWS a fair one. Local. |
| 3:05-3:30 | Measured | `/experiment` results table, or landing section 05: arms A, B, C1, C2. Say **"scripted mock policies"**, or show the LLM numbers from step 4 with the share of LLM decisions. |
| 3:30-3:40 | Close | Landing section "Honest limits", then the repo URL and live site URL. "Every cartel swears silence. Ours can't keep it." |

## Words to avoid

Don't say: "stops all collusion", "fully anonymous", "the agents formed cartels on their own" (unless step 4 measured it), "real BTC" (it's the OMT test token on Signet), or "relayers see nothing". See [09-scope-and-claims.md](09-scope-and-claims.md).

## After recording

1. Watch it once in full. Check: under 4:00, voice clear, no `.env` or key on screen, every number matches your runs.
2. Export as MP4 at 1080p.
3. Upload it where ETHGlobal's submission form asks. Check it plays while logged out.
4. Put the link in the README (step 8).

---

## Done when

- [ ] Video length is 2:00-4:00, at least 720p, your own voice, no speed-up.
- [ ] Every local-chain beat is labelled; every Tachi beat shows an explorer link.
- [ ] Uploaded, and plays while logged out.
