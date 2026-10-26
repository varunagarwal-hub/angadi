# Decisions log

Choices made where the spec was silent, ambiguous or contradictory. Each keeps decisions explainable and the app unbreakable.

## Parsing
- **Template example rows.** Both the Applications example (APP-001 Ravi Kumar) and the Territories example (TER-01 Mysuru) are skipped when they match the template exactly. The Territories example clashes with the real TER-01 (Bengaluru) in the stress file, so keeping it would create two TER-01s. The "Include the example row" toggle brings back both; the example territory is renamed `TER-01-example` if its ID clashes.
- **Required columns.** Application ID, name, city, pin, investment and space are required; the others are optional (missing ones become per-application issues). Territories need ID, pins and open slots; tier falls back to the city's tier, priority to Medium (both flagged).
- **Duplicate IDs.** The second row gets the suffix `#row{n}` and is held with `DUPLICATE_ID`. Duplicate territory IDs get the same suffix with a file note.
- **Blank template.** A file containing only the example row stops with a friendly "no applications found" message instead of an empty workspace.

## Decisions
- **Declined vs On hold.** An application with both a decline reason (funding more than 40% short) and a location problem (pin/city mismatch, unknown city, notes naming another city) is put On hold, not Declined, because the city tier, and with it the minimum investment, may change once the location is confirmed.
- **Overlapping territories.** The spec's default order is "High priority first". In the stress file this sent APP-011 (pin 560037, in TER-01 and TER-03) to TER-01 and pushed out APP-002 (score 93), leaving TER-03's slot to a weaker applicant. The engine now tries every way of counting applicants with overlapping pins (up to 128 combinations) and keeps the one that places the most applicants, then the highest total score. Ties keep the spec's order, so the result is still deterministic, and the dossier explains the choice ("Counting Neha against TER-03 instead of TER-01 lets Priya Sharma take a TER-01 slot").
- **Rank within a territory** counts only applicants competing there: someone counted against another territory isn't listed.
- **Best free pin** also prefers pins that no other applicant asked for (including held ones, who may come back), after "usable coordinates" and before distance.
- **Timeline condition.** `TIMELINE_UNREALISTIC` is added only when the target is shorter than the scoring rule's required months *and* the onboarding plan's opening date really is later than the target, so the condition and the plan never contradict each other.
- **Withdrawn applications** leave the decision list (they are no longer applications) and appear in the change log and the cascade as "Withdrawn".
- **Manager overrides** to Approved/Conditional take a slot before allocation, bumping the lowest-ranked placed applicant. An override that would break the pin rule or exceed open slots is refused with the reason and free pins, and the rules decide instead.
- **Shadow rank ("if fixed").** The engine re-runs with a best-guess fix for each held application: a space contradiction assumes the space exists (owned if the text says "own"), a pin/city mismatch trusts the pin, a medium funding gap assumes the minimum is shown, a location contradiction assumes they stay. Missing pins, invalid investments and duplicates get no guess.
- **Deadlines for applicants without a plan.** For applicants who aren't placed, a mentioned festival is checked against "today + required months" so the dossier can still say "Diwali isn't achievable".

## Dates
Festival dates were checked online on 25 Oct 2026: Diwali (Lakshmi Puja) 8 Nov 2026 and about 28 Oct 2027; Dasara (Vijayadashami) 20 Oct 2026 and 9 Oct 2027; Ugadi 7 Apr 2027; Sankranti 14 Jan 2027. They are stored in `src/engine/config.ts`.

## Infrastructure
- **Rate limits** in `api/*` are kept in memory per serverless instance, so they're approximate across Vercel instances. That's acceptable for a demo; they only protect the free AI and database quotas.

## Map
- **Basemap.** CARTO's free Positron tiles now return an "API key required" image (checked 25 Oct 2026), and since that is a valid image, a tile-error fallback can't catch it. The map uses Esri's free World Light Gray Canvas instead (a similar quiet, light basemap, no key), with attribution, and falls back to OpenStreetMap standard tiles if tiles fail to load.
- **Pins without reliable coordinates** (quality "low" in `pincodes.json`) are drawn on a small ring around their city centre and labelled "Location approximate". They're never used for distance rules.

## Partner messages and training
- **Messages are built from facts, not translated sentences.** Each Kannada and Hindi message is assembled from the decision's codes, pins, amounts and dates, using templates written for each language. Free-text reasons from the engine (which are English) never appear inside a Kannada or Hindi message, so there's no half-translated text.
- **Decision words in Kannada and Hindi messages** carry the English word in brackets, for example "ಅನುಮೋದನೆಗೊಂಡಿದೆ (Approved)", so a message can always be checked against the decision, and so AI-polished text can be validated (it must contain the application ID and the decision word).
- **Dates in messages** use the partner's language (for example "ನವೆಂಬರ್ 8, 2026", "8 नवंबर 2026"); city names use the local script.

## AI and the command bar
- **Rules first, AI second.** Every message goes through the rules parser (`src/engine/intent.ts`). The AI intent parser is asked only when the rules aren't sure, and its output must pass a zod schema and is converted into the same intents. All 22 judge-simulation prompts are handled by the rules alone (tested in `judge.test.ts`), so the demo works identically with AI off.
- **Models.** Checked on 25 Oct 2026: the current stable models are `gemini-3.8-flash` and `gemini-3.5-flash-lite`; that is the default `GEMINI_MODELS`. Free-tier limits are only shown per account in AI Studio.
- **Timeouts.** The spec's 12 s budget is split across the first attempt and the one retry (5.5 s each for chat tasks), so the whole round trip stays under 12 s. The one background enrichment call per upload gets 11 s per attempt and never blocks the screen.
- **Schema fallback.** If Gemini rejects the response schema (HTTP 400), the retry is sent without it; zod validation in the browser still guards the output.
- **AI prose** is shown only if every ID and number in it appears in the decision data and it contains the decision word; otherwise it's dropped silently.
- **Manager confirmations.** Messages like "APP-033 confirms she will stay in Mysuru" mark the matching contradiction as resolved (stored as an override and logged), instead of editing the applicant's notes.
- **Repeated updates.** Saying "APP-017 has withdrawn" a second time is answered with a note ("had already withdrawn") rather than an error, so multi-part messages still apply their other parts.
- **Enrichment in batches.** The spec asks for one enrichment call per upload. With 35 applications a single Gemini call took over 17 s and timed out, so the browser sends batches of 12 in parallel (3 calls for the stress file, up to 150 applications). Each batch is still validated, cached per file, and can never change a status.
- **Rejected keys.** If Google rejects a key (401/403), the retry uses the other key instead of being wasted; only in that case is a third attempt allowed.

## Saving (Neon)
- **Database.** Neon project `namma-angadi` in AWS Singapore (`aws-ap-southeast-1`), the closest region to India the free plan offers. Vercel functions run in Singapore (`sin1`) too, so each save is a short hop.
- **Partner links store a partner-only view.** The spec's `partner_links` table has only token, workspace and application. Because the engine runs in the browser, opening a partner page from the workspace would mean sending the whole file (every applicant's details) to that partner. So the link stores just what that partner may see (their decision, plan, training and message) in an extra `view` column.
- **Change history is rebuilt from events.** Each event stores the structured updates, so reopening `/w/{id}` replays them to rebuild History and Undo. The latest overrides and settings snapshot is the source of truth if the two ever disagree.
- **Saving stops quietly when it isn't configured.** If `DATABASE_URL` is missing, the server says so and the app stops trying; if the database fails, the chip says "Saving paused — your work is safe in this tab" and retries after 2 s, 5 s, 15 s, then every 60 s.
- **Tested on 25 Oct 2026:** saving and reopening in a fresh browser, a deployment with a wrong `DATABASE_URL`, a simulated outage with automatic recovery, and two workspaces in parallel (`scripts/save-test.mjs`).

## Production
- **Smaller first load.** The Excel reader (about 160 KB compressed), the map library and the exporter load only when needed; the reader is fetched in the background once the landing page is idle, so uploads stay instant. The first load went from 410 KB to 160 KB compressed.
- **Framer Motion dropped.** The one orchestrated moment (the processing checklist) uses plain CSS transitions, which look the same and respect reduced motion, without shipping the library.
- **Security headers:** no MIME sniffing, strict referrer policy, no framing by other sites, camera and location off, microphone allowed only for this site (for voice input). API responses are never cached.

## Standout features
- **Stability runs** move three assumptions by ±10% (tier minimums together, minimum size, distance radii): six extra engine runs (about 20 ms for the stress file). The flip message names the applicant's own tier, matching the spec's example ("Would be Waitlisted if the Tier 2 minimum were ₹27.5 lakh"). Skipped for files over 300 applications.
- **Training checks** are true/false statements (5 per module, pass mark 4) rather than multiple choice: easier to translate faithfully into Kannada and Hindi, and quick on a phone. "Training passed" in the readiness gate ticks itself once every module check is passed.
- **Voice input** uses the browser's own speech recognition (free, no key); the mic is hidden where it isn't supported. Spoken Kannada or Hindi goes through the same pipeline, so the AI helps with phrasing the rules don't recognise.
- **The guided tour** skips itself in automated test browsers (`navigator.webdriver`) so test scripts aren't blocked; people see it once per browser.
- **Pipeline sales figure** is monthly sales (not profit) from the per-tier assumption, summed over placed partners.
- **Backup AI provider.** `BACKUP_AI_KEY` adds a second provider, tried only after Gemini fails. The provider is recognised from the key: Groq (`gsk_…`, free tier) or xAI Grok (`xai-…`, paid). Model names come and go and not every account has every model (on 25 Oct 2026 Groq said `llama-3.3-70b-versatile` "does not exist" for this account), so the backup tries the provider's current models in order and remembers the first that works (currently `openai/gpt-oss-120b`); `BACKUP_AI_MODEL` pins one. `/api/health?keys=1` gives the backup a real command-bar message to confirm it can stand in for Gemini. Both use the same prompts, JSON output and zod validation, so nothing downstream changes.

## Confirmed partners are kept across uploads (the desk)

- **Problem:** each upload was its own workspace, so a store confirmed yesterday was invisible to today's file, and a manager could place a second store in the same pin.
- **Decision:** a "desk" holds every confirmed partner, independent of uploads. It lives in the browser (localStorage) and is saved write-behind to Neon (`desks` table, `api/desk.ts`). A desk link (`/d/{id}`) opens it on another device.
- **Confirm:** only Approved or Conditional decisions with an assigned pin can be confirmed. Confirming locks the decision as a manager decision on that pin (so later updates in the same upload can't move it) and creates onboarding tasks from the decision's next steps and plan milestones.
- **Later uploads:** a partner confirmed in another upload becomes a store with code `CP-xx` on its pin, so the pin rule blocks it like an existing store. By default each one also uses one open slot of its territory; if the team's file already subtracts confirmed stores, one click ("My file already counts them") gives the slots back. A row in a new file that is the same person (same name, and same pin or application ID) is not decided again and is listed in the banner.
- **Why not merge files:** IDs restart in every export (APP-007 can be a different person next week), so matching is by name and pin, never by ID alone.
- **Tracking:** each task has a status (To do, In progress, Done, Blocked), an owner and a due date; every change and every note is written to the partner's log with a timestamp. "Store opens" marked done turns the partner to Open.

## Fonts and map detail (26 Oct)

- **Fonts:** Bricolage Grotesque and Instrument Sans are now common in other teams' demos, so headings use **Sora** and body text **Figtree**. Both are free Google fonts and both keep figures the same width, so scores and pins line up. Kannada and Hindi still use Noto Sans.
- **Map:** the default style is now Esri World Street Map, which shows town and area names at every zoom level. "Simple" (light grey with a labels layer on top) and "Satellite" (imagery with places and boundaries) are one click away, and the choice is remembered. Territory IDs are written on the map from zoom 11. Dark mode uses Esri Dark Gray with its labels layer. OpenStreetMap is still the fallback if Esri tiles fail.

## Shared partner checklist, value reading, fonts (27 Oct)

- **Shared checklist:** the pre-opening checklist behind a partner link is stored with the link (`partner_links.checks`). The partner ticks items on their page and the team ticks them in the Plan tab or the Onboarding tracker; both sides poll every 15 seconds and on focus, and each tick records who ticked it and when. The partner's ticks are also written to the confirmed partner's action log. The link token is the partner's only key, the same as viewing the page.
- **Reading values:** English number words ("forty lakh", "twelve") are read as numbers; experience written as a year ("since 2012", "2015") counts the years since then; "fresher", "none" and "nil" mean 0 years. An investment above ₹5 crore (`SANITY.investmentMaxLakh`) puts the application on hold as a probable typing slip, rather than approving it.
- **Fonts:** Archivo at 112% width for headings and IBM Plex Sans for text (IBM Plex Sans Devanagari for Hindi), replacing Sora and Figtree, which still looked too similar to other demos.
- **Dark map:** in dark mode the Streets style is the street map darkened with a CSS filter, so it keeps its detail and looks different from Simple (dark grey canvas).
- **Stress-test sheets:** `scripts/make-stress-sheets.mjs` builds five hand-off workbooks on top of the official template in `stress-test-sheets/`, each with a "What to expect" sheet.

- **Fonts, again (27 Oct):** Archivo and IBM Plex Sans still read as basic, so headings are now **Fraunces** (a soft modern serif) and text is **Onest**. Six pairings were compared side by side; Young Serif was ruled out because its figures sit below the line (APP-oo7). PIN box digits use Onest so they stay crisp and aligned.
