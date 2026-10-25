# Namma Angadi — franchise expansion desk

**Live:** https://namma-angadi-desk.vercel.app · no login needed

*Namma Angadi* (ನಮ್ಮ ಅಂಗಡಿ) is Kannada for "our shop". It turns a spreadsheet of franchise applications into decided, explained, ready-to-open stores: every applicant gets one decision with plain reasons, a pin code, and what would change it. Partners who move forward get next steps, an onboarding timeline, a training plan in their language, and a WhatsApp message ready to send.

Built for **Case 1: Franchise Partner Acquisition, Geo-Selection & Onboarding**.

## Using it

1. **Upload** the applications workbook (the template's Applications, Territories and Existing stores sheets), or click **Load sample file**.
2. **Review decisions.** The bar at the top counts Approved, Conditional, On hold, Waitlisted and Declined. Pick anyone in the queue to see:
   - **Why**: the decision in plain words, reasons, what would change it (with *Simulate* buttons), the competition, and the readiness score with the rule behind every point.
   - **What next**: conditions with deadlines, and next steps with owners and dates.
   - **Plan**: the onboarding timeline with today and the applicant's target date, and a payback estimate.
   - **Training**: modules in English, Kannada or Hindi, personalised to the partner.
   - **Message**: a WhatsApp-ready message in the partner's language.
   - **Data**: "you wrote → we read" for every field, and every issue found.
3. **Ask or update** in the command bar at the bottom (Ctrl K):
   - "Why is APP-007 on hold?" · "Who is competing for pin 560043?" · "Compare APP-024 and APP-025"
   - "APP-012 has now found a ground-floor space" · "APP-017 has withdrawn" · "TER-09 now has 1 open slot"
   - "What if APP-021 had 30 lakh?" (preview only) · "Approve APP-018 anyway, the area manager knows her" (logged override)
   - Every change re-runs all decisions and shows who else moved. **Undo** is one click; everything is in **History**.
4. **Settings** ("How we decide") explains the rules and lets you change the assumptions; **Export** downloads Decisions, Onboarding plans and the Change log as Excel.
5. **Today's actions** turns decisions into the team's to-do list (calls for holds with ready info requests in the partner's language, approvals to send, recruitment posts in Kannada and English for unfilled slots). **Pipeline** shows openings by month, capital, slots filled and pilot metrics, and prints a one-page committee summary.
6. **Share with partner** (Message tab) creates a private page in the partner's language with their decision, steps to opening, training and checklist. It never shows scores or other applicants.
7. Plan has a **pre-opening readiness** checklist; Training has a **5-question check** per module in English, Kannada or Hindi. Managers can **change a decision** with a logged reason; anything breaking the pin rule is refused. **Close call** and **Sensitive** badges flag decisions worth a human look. The mic in the command bar takes **voice** in English, Kannada or Hindi.

The map shows territories, the brand's 10 existing stores (red squares) and every applicant; the **Territories** tab shows slots, pins and who's next in line.

## How decisions are made

Rules decide, AI assists, people confirm.

- A deterministic engine (`src/engine/`) makes every decision. The same file always gives the same result.
- **The pin-code rule is never broken:** no two new stores in one pin, none on an existing store's pin, never more stores than a territory's open slots. Five checks run after every change; the header shows *Rules check passed*.
- Missing or contradictory details → **On hold**, with the exact question to ask. Investment far below the tier minimum → **Declined**, with a suggestion that fits. Everyone else gets a readiness score out of 100 (capital, operator, site, timeline, location) and slots go in rank order. Placed with something to fix → **Conditional** (with deadlines); otherwise **Approved**. The rest are **Waitlisted** in order.
- AI (Gemini) only reads free text, understands unusual phrasing, and writes summaries. It can never set a status, and the whole app works with AI switched off (add `?ai=off` to the address to try).

Judgement calls the spec left open are recorded in [`docs/DECISIONS_LOG.md`](docs/DECISIONS_LOG.md). The full build spec is [`docs/SPEC.md`](docs/SPEC.md).

## Privacy

The file is processed in your browser. A private copy is saved so the workspace can be reopened from its `/w/…` address; nobody can find it without the link, and there is no way to list workspaces. Only the free-text answers are sent to the AI helper. Settings has **Delete this workspace**.

## Tech

Vite + React + TypeScript + Tailwind, zustand, Leaflet (Esri Light Gray tiles), SheetJS, zod, Vitest. Hosted on Vercel; serverless functions in `api/` (Gemini proxy, health, saving). Neon Postgres stores inputs and change events (write-behind: no click ever waits on it).

### Run locally

```bash
npm install
npm run dev        # http://localhost:5173 (rules only; no API)
npm test           # 80+ tests, including the full judge simulation
npm run build
```

### Environment variables (Vercel → Project → Settings → Environment Variables)

| Name | What |
|---|---|
| `GEMINI_API_KEY` | Google AI Studio key (server only) |
| `GEMINI_API_KEY_2` | Optional backup key |
| `GEMINI_MODELS` | `gemini-3.8-flash,gemini-3.5-flash-lite` |
| `DATABASE_URL` | Neon pooled connection string (server only) |
| `BACKUP_AI_KEY` | Optional backup AI used only if Gemini fails: a Groq key (`gsk_…`, free) or an xAI Grok key (`xai-…`) |
| `BACKUP_AI_MODEL` | Optional: pin the backup model (otherwise the first available current model is used) |

Without them the app still works: AI shows "AI assist offline — rules engine running" and saving shows "Saving paused". `GET /api/health` reports `{ ai, db }`; `/api/health?keys=1` checks each Gemini key without revealing it.

Database tables: [`db/schema.sql`](db/schema.sql).

### Useful scripts

- `PRINT_TABLE=1 npx vitest run table` — decision table for the stress file
- `JUDGE=1 npx vitest run judge` — the 22 judge-simulation prompts with answers
- `node scripts/save-test.mjs` — save, reopen in a fresh browser
- `node scripts/a11y.mjs` — accessibility check (axe)
- `node scripts/review.mjs` — screenshots of every screen at 1440 and 390 px
