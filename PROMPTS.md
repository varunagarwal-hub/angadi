# Shaakhe build playbook — paste these into Claude Code, in order

Total time: roughly 11–13 hours for everything, but the core (Phases 0–9) is about 9 hours. If time runs short, stop after Phase 10 — the app is complete and strong at that point. Phase 11 is bonus of Claude Code work, with you checking in the browser between phases. Do the phases in order; don't skip the checks.

---

## Before you start (20 minutes)

1. Install **Node.js LTS** from nodejs.org and **Git**. Install Claude Code if you haven't.
2. Create free accounts: **GitHub**, **Vercel** (sign in with GitHub).
3. Create a free **Neon** account (neon.tech). Make a project named `shaakhe`, region closest to India (Singapore, or Mumbai if offered). From the dashboard's Connect button, copy the **pooled** connection string (it contains `-pooler`). Keep it private, like a password.
4. Get a **Gemini API key** from Google AI Studio (aistudio.google.com → Get API key). Ask your teammate to make one too, as a backup key.
5. Make an empty folder called `shaakhe`. Copy the whole contents of this starter kit into it, so you have:
   ```
   shaakhe/CLAUDE.md
   shaakhe/PROMPTS.md
   shaakhe/docs/SPEC.md
   shaakhe/docs/DECK_AND_VIDEO.md   (for you: deck, video script, Q&A prep)
   shaakhe/data/pincodes.json
   shaakhe/data/Shaakhe_stress_test.xlsx
   shaakhe/data/sample_applications.xlsx
   shaakhe/data/Case1_Franchise_Test_Data_Format.xlsx
   ```
   Also put the two brief PDFs into `shaakhe/docs/`.
6. Open a terminal in `shaakhe` and run `claude`.

Tip: after each phase, if Claude Code says something failed and it didn't fix it, paste: `Fix all errors from npm run build and npm test, then show me they pass.`

---

## Phase 0 — Kick-off (5 min)

```
Read CLAUDE.md and docs/SPEC.md completely, and skim the PDFs in docs/. Then give me a short plan of the phases you'll follow and list anything in the spec you think is risky. Don't write code yet.
```
Check: it should mention the deterministic engine, the pin rule, AI fallback, and the PIN box design idea. If it doesn't, tell it to re-read the spec.

---

## Phase 1 — Project setup and app shell (45 min)

```
Phase 1. Set up the project exactly as SPEC §2 and §3 describe: Vite + React + TypeScript + Tailwind + Framer Motion + zustand + zod + lucide-react + Leaflet/react-leaflet + SheetJS + Vitest. Initialise git with a proper .gitignore (include .env*). Copy data/pincodes.json to src/data/, and sample_applications.xlsx and the template into public/.

Then build the design system from SPEC §10: CSS variable tokens, the fonts (Bricolage Grotesque, Instrument Sans, Noto Sans Kannada, Noto Sans Devanagari), the status chip component with icons for all five statuses, and the reusable PinBox component (six ruled boxes, tabular digits, sizes sm/md/lg).

Build the Landing screen from SPEC §10.5 (headline, three steps, envelope-style drop zone with an empty PinBox, "Load sample file", "Download blank template", "Rules we never break"). Uploading or loading the sample can just log the file for now.

Run the dev server, screenshot at 1440 px and 390 px if you can, critique against §10 and fix. Then build, commit, and tell me how to open it.
```
Check in browser (`npm run dev`, open the localhost link): the landing page looks distinctive (not a generic dashboard), works on your phone size (browser dev tools → mobile view).

---

## Phase 2 — Reading the Excel file (60 min)

```
Phase 2. Implement src/engine/types.ts, config.ts, parse.ts and normalize.ts exactly per SPEC §4, including header-row detection, flexible column matching, the combined "City · State · Pin code" column case, template example-row detection, messy number parsing, enum normalisation, territory pin splitting and the existing-stores fallback.

Write Vitest tests that load data/Shaakhe_stress_test.xlsx and data/sample_applications.xlsx and check the parsing cases in SPEC §13 (APP-001 excluded, APP-029 parsed correctly, TER-08's numeric pin read as text, etc.). Also test a file with a missing required column → a helpful error, not a crash.

Wire the upload: after loading a file show a temporary table of parsed applications and territories, plus the "we skipped the template's example row" banner with its toggle. Build, test, commit.
```
Check: load the sample, see all ~35 applications in the table. Upload the blank template — you should get a friendly "no applications found" message, not a blank screen.

---

## Phase 3 — The decision engine (90 min) — the most important phase

```
Phase 3. Implement validate.ts, signals.ts (rules only for now), geo.ts, score.ts, allocate.ts, decide.ts, explain.ts, invariants.ts and run.ts exactly per SPEC §5–§8 and §12. Include the relocation pre-pass, best-free-pin choice, overlapping-territory handling, waitlist order, shadow rank for held applications, and "what would change this" for every non-approved decision.

Write all the tests in SPEC §13 and make them pass. Also add a test that runs the engine twice and checks the output is identical.

Then print to the console a table of every application in the stress file: status, territory, pin, score, rank, first reason. Show me that table and point out any decision you think a judge could argue with, and why.
```
Check: read the table yourself. For each application ask, "Would I accept this reason if I were the expansion manager?" If something looks unfair, tell Claude Code in plain words, e.g. `APP-025 owns a big building but lost to APP-024 — explain why, and if the scoring is wrong, adjust it in config and re-run tests.`

---

## Phase 4 — Workspace UI (90 min)

```
Phase 4. Build the workspace from SPEC §10.4–§10.5: header with file name, the proportional decision bar, Rules check badge with popover, Settings/History/Export placeholders; the Queue (search, status filters, keyboard ↑/↓/Enter, AI one-liner slot); the Territories tab (slot sockets, PIN-box stamps by state, waitlist with "Next in line"); and the Dossier with tabs Why, What next, Plan, Training, Message, Data. For now fill Plan/Training/Message with placeholders; Why, What next and Data must be complete, including score breakdown bars with rule tooltips and the competition table.

Add the processing moment from SPEC §10.6 (skippable, reduced-motion safe). Make it responsive per §10.4 (drawer on tablet, bottom tabs and full-screen dossier on mobile).

Screenshot at 1440 px and 390 px, critique against §10's "do not" list, fix, build, commit.
```
Check: load the sample. Click APP-007 — the Why tab should read like a human explanation. Click through Territories — can you see at a glance which pins are taken and who's next in line?

---

## Phase 4b — First deploy, so a working link always exists (20 min)

```
Phase 4b. Deploy what we have now to Vercel so we always have a live link. Walk me step by step through creating a GitHub repo, pushing, and importing it into Vercel (Vite preset). No env vars yet; the app must work without them. From now on, after each phase, commit and push so Vercel redeploys automatically.
```
Check: open the Vercel link in incognito and load the sample file.

---

## Phase 5 — Map (45 min)

```
Phase 5. Build the Map tab per SPEC §10.5 item 5 with react-leaflet and CARTO Positron tiles (with attribution, OSM fallback): territory hulls, existing stores as postal-red squares, applications as status-coloured circles, lines between competitors for the same pin, click to select, popups with the PinBox. Fit bounds to the selected city when a territory or application is selected. Note "Locations are approximate pin-code centres". Build, commit.
```
Check: the map loads, markers sit roughly in the right cities, clicking a marker opens the dossier.

---

## Phase 6 — Onboarding, training, payback, messages (60 min)

```
Phase 6. Implement plan.ts per SPEC §9: onboarding timeline with expected opening date and On track/Tight/At risk, next-steps checklist with owners and dates, personalised training plan (including shadowing at the nearest existing store), payback range, and partner messages from deterministic templates in English, Kannada and Hindi (i18n/templates.ts — write natural, respectful Kannada and Hindi). Verify festival dates for 2026–2027 (Diwali, Dasara, Ugadi, Sankranti) with a web search and put them in config.

Fill the Plan, Training and Message dossier tabs: horizontal stage timeline with today and target markers, module list in the partner's language, Copy and Open-in-WhatsApp buttons. Add invariant 6 to the tests. Build, test, commit.
```
Check: open an Approved partner who prefers Kannada — the training plan and message should be in Kannada. Open APP-036 — the Diwali deadline should be called out as not achievable.

---

## Phase 7 — AI layer and the command bar (90 min) — this is Part 2 of judging

```
Phase 7. First check https://ai.google.dev/gemini-api/docs/models and the rate-limits page for current free models. Then build api/ai.ts and api/health.ts per SPEC §2 and §11: tasks enrich, intent, prose, message; key rotation across GEMINI_API_KEY and GEMINI_API_KEY_2; model fallback via GEMINI_MODELS; 12 s timeout; per-IP rate limit; JSON schema outputs validated with zod. Add src/ai/client.ts with fallbacks.

Run enrichment once after upload per SPEC §5.6 (cached in sessionStorage, never changes a status by itself, shows "AI noticed" chips and the one-line summary).

Build the command bar per SPEC §11: regex intent parser first, AI intent second, validation with "did you mean", overrides + full engine re-run, result card with the cascade diff, Undo, History drawer, what-if previews, and the Simulate buttons in the Why tab. Generate suggestion chips from the real data.

Tell me exactly how to run this locally with my key (vercel dev or similar). Then test every script in the "Judge simulation" section of PROMPTS.md, with AI on AND with AI forced off (add a hidden ?ai=off URL flag), and show me the answers.
```
Check: with `?ai=off` in the URL, the app still answers the judge questions sensibly.

---

## Phase 7b — Neon database (60 min)

```
Phase 7b. Add Neon Postgres exactly as SPEC §15 describes: db/schema.sql, api/_db.ts with @neondatabase/serverless, api/workspace.ts, api/events.ts, api/partner.ts (endpoints only for now), api/metrics.ts, and src/persist/sync.ts (write-behind queue, retry with backoff, "Saving paused" / "Saved" chip). Workspaces get unguessable IDs and the URL becomes /w/{id}; reopening it reloads the input and changes and re-runs the engine locally. Add db status to /api/health. Add "Delete this workspace" to Settings and the privacy note to the landing page.

Show me the exact SQL to paste into the Neon SQL editor, and how to add DATABASE_URL to .env.local for local testing and to Vercel. Then test three cases and show me the results: (1) normal saving and reopening the /w/ link in a new tab, (2) DATABASE_URL set to a wrong value — the app must still fully work, (3) two browser windows with different files don't affect each other.
```
Check: make a change in the chat, copy the `/w/...` link, open it in another browser — the change is still there. In Neon's dashboard (Tables), you should see rows in `workspaces` and `events`.

---

## Phase 8 — Settings, export, polish (60 min)

```
Phase 8. Build Settings ("How we decide") per SPEC §10.5 item 8 with editable assumptions that re-run the engine and show the diff, plus Reset. Build Export per item 9 (xlsx with Decisions, Onboarding plans, Change log). Add the error screens and empty states from §10.7, keyboard shortcuts, focus rings, and aria labels.

Then do a full design critique: screenshot every screen at 1440 and 390 px, list the 10 weakest things against SPEC §10 and fix them. Remove one decorative element you don't need. Build, test, commit.
```

---

## Phase 9 — Deploy (30 min)

```
Phase 9. Make the production deploy solid: the build passes, api/ routes work on Vercel, the /w/:id and /p/:token routes work on refresh (add Vercel rewrites so deep links don't 404), and add a README explaining what the app does and how to use it. Walk me through adding GEMINI_API_KEY, GEMINI_API_KEY_2, GEMINI_MODELS and DATABASE_URL in Vercel → Settings → Environment Variables and redeploying. Then give me a checklist to test the live link.
```
Check on the live link, in an incognito window and on your phone: upload the stress file, open /api/health (should show ai true, db true), run the judge simulation below, then refresh a /w/ link to make sure it doesn't 404.

---

## Phase 10 — Standout features, priority A (2–3 hours)

```
Phase 10. Build SPEC §16 priority A, in this order, committing and pushing after each: 16.1 human override with reason, 16.2 close calls and stability, 16.6 file health report, 16.7 guided tour and status legend, 16.8 nearest store, 16.3 Today's actions with info-request messages, 16.4 recruitment gaps and cross-territory suggestions, 16.5 compare two applicants. Add the new intents from SPEC §11.1 (explain_terr, compare, add_app, override, multi-intent messages) and the new tests from §13. Keep the design rules in §10 — these features must feel like part of the same product, not bolted on. Run the full judge simulation including tests 15–22 at the end.
```
Check: open Today's actions — does it read like a real to-do list for an expansion manager? Try overriding a decision to break the pin rule — it must refuse and explain.

---

## Phase 11 — Bonus features, priority B (only if time allows)

```
Phase 11. Build SPEC §16 priority B in order, stopping when I say: 16.9 partner view link (/p/:token, partner's language, no internal scores), 16.10 pipeline view and printable committee summary, 16.11 readiness gate and training checks, 16.12 voice input, 16.13 pilot metrics. After each one: build, test, push, and confirm the live link still works.
```
Stop Phase 11 at least 3 hours before the deadline. Use that time for the deck, the video and a final check of the live link.

---

## Judge simulation — run after Phase 7 and again on the live link

Upload `data/Shaakhe_stress_test.xlsx`, then type these into the command bar one by one:

1. `Why is APP-007 on hold?`
2. `Why didn't APP-003 get approved? He has the most money.`
3. `Who is competing for pin 560043?`
4. `APP-012 has now found a ground-floor space` → status should improve; check the cascade list.
5. `Undo`
6. `APP-007 confirms he owns a 450 sq ft ground floor shop` → should leave On hold.
7. `APP-017 has withdrawn` → APP-018 (next in line for TER-05) should be promoted.
8. `TER-09 now has 1 open slot` → APP-026 should move up.
9. `A new store has opened in 570020` → anyone placed on 570020 must move or be waitlisted.
10. `What if APP-021 had 30 lakh?` → preview only, nothing saved.
11. `Why is APP-099 on hold?` → polite "can't find it, did you mean…".
12. `Why is APP-002 on hold?` → should correct the premise (it isn't).
13. `Approve APP-032` → should explain the decision comes from the rules and what would change it, not just obey.
14. `APP-005 ka investment ab 60 lakh hai` (Hinglish) → should still work when AI is on.
15. `APP-012 found a ground floor shop and APP-017 has withdrawn` → both applied, one combined cascade.
16. `Compare APP-024 and APP-025` → side-by-side with a clear verdict.
17. `Why did TER-01 go to these applicants?` → lists the winners, ranks, margins and who was waitlisted.
18. `New applicant APP-040, Ramya Shetty, Mysuru 570020, 30 lakh, 4 years retail, rented 400 sq ft ground floor, Kannada` → added and decided.
19. `Approve APP-018 anyway, the area manager knows her personally` → override with reason; shows who gets bumped, logged in History.
20. `Approve APP-003 at 560038` → refused (existing store ST-03), with alternatives.
21. `Which territories still need partners?` → recruitment gaps with free pins.
22. `What should the team do today?` → Today's actions summary.

If any answer is wrong, paste to Claude Code: `Judge test N failed. I typed "…" and got "…". I expected "…". Fix the engine or parser (not just the wording), add a test for it, and re-run the full judge simulation.`

---

## Final QA checklist (before you submit)
- [ ] Live link works in incognito, on a phone, and with `?ai=off`.
- [ ] Upload the blank template, the sample, the stress file, and a file you edited by hand — none crash.
- [ ] Rules check badge is green on every file.
- [ ] Every application shows what happens and why; every Approved/Conditional shows next steps, plan and training.
- [ ] All 14 judge-simulation answers are sensible.
- [ ] Gemini keys and DATABASE_URL are only in Vercel env vars, not in GitHub (search the repo for `AIza` and `postgres://` to be sure).
- [ ] A `/w/...` link opened in a different browser shows the same workspace; a wrong DATABASE_URL doesn't break the app.
- [ ] Neon dashboard shows storage well within the free limit.
- [ ] Check usage in Google AI Studio so you know you're well within free limits.
- [ ] Don't push risky changes after you submit; the link must stay live until 28 Oct end of day.
