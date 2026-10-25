# Deck, video and Q&A guide

The MVP is 35% of the score; the deck carries 45% (problem 20, adoption 15, communication 10), and the live round 20%. Don't leave these to the last hour. Replace anything in [brackets] with your real numbers and screenshots.

---

## The 8 slides (fixed structure)

### 1. Title
Shaakhe — franchise expansion desk. Case 1. Both names. MVP link and video link (shortened, also as QR codes). One line: "From a pile of applications to decided, explained, ready-to-onboard stores."

### 2. Problem breakdown (20% with slides 3–4)
- **Who has the problem:** the expansion team (expansion manager, regional BD, onboarding/training lead); the franchise partner waiting for an answer; the brand's existing store owners (cannibalisation).
- **What it costs today:** weeks from application to decision; good partners drop out while waiting; inconsistent judgement between managers; stores opened too close to existing ones; partners opening untrained. Quantify with clearly labelled assumptions, e.g. "[N] applications a month × [X] hours of manual screening each = [Y] manager-days".
- **Sub-problems (draw as a funnel or journey):** 1 Intake and data quality → 2 Partner fit → 3 Location viability (pin rule, cannibalisation, payback) → 4 Allocation when several compete → 5 Decision + explanation → 6 Onboarding plan → 7 Training → 8 Keeping decisions right as facts change → 9 Recruiting for unfilled territories.

### 3. Scope
- **Solved:** 1–9 above in the MVP, plus follow-up questions and updates.
- **Left out, and why:** legal agreement drafting and e-signing, payments and franchise-fee collection, real KYC verification, live footfall/demographic data, CRM integration. Reason: each needs paid data or regulated processes; the MVP keeps clean hooks (export, partner links, event log) for them.

### 4. Assumptions and data — each with how you'd check it in the real world
| Assumption | Value in MVP | How we'd validate |
|---|---|---|
| Minimum / recommended capital by tier | ₹35/45 L, ₹25/35 L, ₹18/25 L | brand's franchise disclosure documents; P&L of 5 existing stores |
| Minimum space 300 sq ft, ground or mall | | fit-out plans and sales per sq ft of existing stores |
| Cannibalisation radius 1.5–3 km (T1), 2.5–5 km (T2/3) | | before/after sales of ST-01–ST-10 when a nearby store opened |
| Onboarding ~10–14 weeks | | timelines of the last 10 openings |
| Revenue and margin for payback | ₹9 / 6.5 / 4.5 L per month; 12–14% | existing store P&Ls by tier |
| Pin-code centre ≈ store location | approximate | replace with the actual site address and geocode |
Add: "All assumptions are editable in the app's Settings, and the app shows which decisions are sensitive to them." (screenshot of the stability badge)

### 5. Solution and MVP — one simple diagram
Upload Excel → read and clean → AI reads free text (suggests only) → rules engine: checks, scores, allocates with the pin rule → decision + reasons + what would change it → onboarding plan, training, partner message → command bar: ask or update → engine re-runs → cascade + log (saved to Neon). Mark clearly: "Rules decide. AI assists. Managers can override with a reason."

### 6. Adoption (15% with slide 7)
- **Day-to-day users:** expansion manager (decisions, overrides), regional BD (Today's actions, info requests), onboarding lead (plans, training), partner (partner view link).
- **What changes for them:** screening a batch goes from days to minutes; they review exceptions (holds, close calls, sensitive decisions) instead of every row; every decision has a written reason they can forward.
- **Why they might resist, and our answer:**
  - "A machine can't judge a partner" → it doesn't make the final call on edge cases; close calls are flagged for humans and every decision can be overridden with a reason.
  - "I don't trust the score" → every point is explained, assumptions are visible and editable, stability is shown.
  - "More work to learn a tool" → it takes the same Excel they already use; no login.
  - "It'll be wrong" → see slide 7, error handling.
- Use ADKAR lightly as the spine (awareness → desire → knowledge → ability → reinforcement) but lead with these specifics, not framework headings.

### 7. Rollout plan
- **Pilot (4 weeks):** one city, e.g. Mysuru (Tier 2, existing stores, manageable volume). Run *in parallel*: managers decide as usual, Shaakhe decides too; compare.
- **Phase 2 (weeks 5–12):** all Karnataka territories; Shaakhe first, managers review exceptions.
- **Phase 3:** other states; connect to CRM and e-sign.
- **When the tool is wrong:** manager overrides with a reason → logged → weekly review of overrides → adjust rules/assumptions in Settings → re-run shows what would have changed.
- **Metrics that prove it works and is used:** application-to-decision time (target: same day); share of decisions accepted without override (target > 80%, but not 100% — that would mean nobody's looking); holds resolved within 7 days; application-to-opening time; % partners passing the readiness gate on first attempt; zero pin-rule violations. **Usage proof metric:** % of new applications processed through Shaakhe each week, and override reasons logged per week (from the Pilot metrics panel).

### 8. Open slide + one brownie-point add-on
Pick **cost at real volume** (it's concrete and few teams will do it):
- Inputs: applications per month, tokens per application for AI reading (~1.5k), tokens per follow-up question (~1k), follow-ups per application.
- Look up current Gemini Flash paid pricing and Neon's paid plan; compute monthly cost for 1,000 and 10,000 applications. Expect the AI cost to be tiny relative to one manager-day; say so with your numbers.
- Also mention scale challenges briefly: real geocoding of sites, data quality from partners, keeping assumptions updated.

---

## The 1-minute video (show how to use it)

Record the **live link**, not localhost. 1080p, browser zoom 110%, no notifications.

| Time | Show | Say |
|---|---|---|
| 0–7 s | Landing page | "Shaakhe turns franchise applications into decided, ready-to-open stores." |
| 7–15 s | Upload the stress file; processing moment; Rules check badge | "Upload the brand's Excel. It checks every application and never puts two stores in one pin code." |
| 15–27 s | Queue → APP-007 Why tab; Territories board | "Every applicant gets a decision, the reasons, and what would change it. Here, competing applicants for the same territory." |
| 27–37 s | Approved partner → Plan and Training tabs (Kannada) | "Partners who move forward get next steps, an onboarding timeline and training in their language." |
| 37–52 s | Command bar: "Why is APP-007 on hold?" then "APP-012 has now found a ground-floor space" → cascade card | "Ask why, or tell it something new. It re-decides and shows everyone affected." |
| 52–60 s | Today's actions, then the link | "And it turns decisions into the team's to-do list. Try it at [link]." |

---

## Live round (20%) — likely judge questions

- **Why not let the AI decide?** Consistency, explainability, and it works when AI is down. AI reads messy text and writes; rules decide; humans override.
- **How did you choose the weights?** From what drives a store's success in the brief (capital, operator, site, timeline, location). They're editable, and the app shows which decisions would flip if they changed.
- **Two applicants want the same pin — what happens?** Higher readiness score wins; the other is redirected to a free pin if they have no space yet, otherwise waitlisted with their rank; the margin is shown and close calls are flagged.
- **What if the data is wrong?** Contradictions put the application on hold with the exact question to ask; one click drafts the message to the partner.
- **What about cannibalisation with only pin codes?** Approximate pin-centre distances, used only where location data is reliable; otherwise a territory-level rule, and the app says so.
- **How is applicant data protected?** Processed in the browser, private workspaces behind unguessable links, only free-text answers sent to the AI, delete button.
- **What breaks at scale?** Geocoding, partner data quality, assumption drift. Plan: real addresses, verification steps, quarterly assumption review using override logs.
- **Why would the expansion team actually use it?** It uses their existing Excel, needs no login, and removes the most tedious part (screening and chasing missing information).

Prepare: both teammates can run the demo; a backup screen recording in case the venue Wi-Fi fails; the stress file on the laptop.

---

## Things teams usually forget
- The judges' file may keep the template's example row — handled.
- Deep links (/w/…) 404ing on refresh — Phase 9 adds rewrites.
- A key accidentally committed to GitHub → Google disables it → the AI goes dark during judging. Search the repo before submitting.
- Changing code after submission and breaking the live link. Freeze after submitting; if you must change something, test on a Vercel preview deployment first.
- The deck must be exactly 8 slides.
