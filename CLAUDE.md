# CLAUDE.md — working rules for this repo

You are building **Namma Angadi**, a hackathon MVP for "Case 1: Franchise Partner Acquisition, Geo-Selection & Onboarding". The full spec is in `docs/SPEC.md`. Read it fully before any work, and re-read the relevant section before each phase. The original brief PDFs, if present, are in `docs/`.

The team building this cannot write JavaScript. You own all code, setup, testing and debugging. Explain what you did in plain language at the end of each phase, and tell them exactly what to check in the browser.

## Hard rules
1. **Decisions come only from the deterministic engine in `src/engine/`.** The LLM never sets a status. Same input → same output. AI-only findings are shown as "Needs a human look" chips.
2. **Everything must work with AI turned off.** Every AI call: 12 s timeout, one retry with the next key/model, then a deterministic fallback. Never block the UI waiting for AI beyond that.
3. **The engine runs in the browser; Neon Postgres is write-behind storage only** (SPEC §15). Each upload is a private workspace with an unguessable ID. No login, nothing shared between workspaces, and no click ever waits on the database. If Neon fails, the app keeps working and retries quietly.
4. **Never crash on bad data.** Unreadable values become named issues on the application. Wrap the pipeline in try/catch and show a helpful error screen.
5. **The pin-code rule is sacred:** never two stores in one pin, never on an existing-store pin, never more than the open slots. `src/engine/invariants.ts` checks this after every run.
6. **Secrets only on the server** (`GEMINI_API_KEY*`, `DATABASE_URL` in env vars, used only in `api/*`). Never in client code, never committed. Add `.env*` to `.gitignore`. Database queries are always parameterised.
7. Free tools only. No paid services, no services that sleep (no Streamlit/HF Spaces).

## Build order
Core first, extras later: parsing → engine + tests → workspace UI → map → plans → AI + command bar → Neon persistence → settings/export → deploy → SPEC §16 priority A → priority B. Never start a §16 feature while a core test is failing. Deploy early (after the workspace UI works) and redeploy after each phase, so a working link always exists.

## How to work
- Work in the phases given in the user's prompts. At the end of each phase: run `npm run build` and `npm test`, fix every error, then `git commit` with a clear message.
- Engine code is pure TypeScript with unit tests in `src/engine/__tests__/`, run against `data/Shaakhe_stress_test.xlsx`. The tests listed in SPEC §13 are mandatory.
- Put every assumption number in `src/engine/config.ts`; never hard-code thresholds elsewhere.
- Follow the design system in SPEC §10 exactly (tokens, fonts, layout, motion limits, "do not" list). Before calling a UI phase done, run the dev server and, if Playwright is available (`npx playwright`), take screenshots at 1440 px and 390 px wide and critique them against §10; fix what looks generic, cramped or misaligned.
- Before using any Gemini model name, check https://ai.google.dev/gemini-api/docs/models for the current free models and set them via `GEMINI_MODELS`.
- If something in the spec is impossible or contradictory, choose the option that keeps decisions explainable and the app unbreakable, note it in `docs/DECISIONS_LOG.md`, and continue. Don't stop to ask unless you're truly blocked.
- Keep user-facing text in plain, sentence-case English with specific numbers, pins and IDs. Decision words: Approved, Conditional, On hold, Waitlisted, Declined.
