# Live-link checklist

Link: **https://namma-angadi-desk.vercel.app** (also https://angadi-six.vercel.app)

Do this in an **incognito / private window** on a laptop, then again on **your phone**. Allow about 15 minutes.

## 1. The link works for a stranger
- [ ] Opens with no login, password or Vercel page.
- [ ] https://namma-angadi-desk.vercel.app/api/health shows `"ai":true,"db":true`.
- [ ] https://namma-angadi-desk.vercel.app/api/health?keys=1 shows `"ok":true` for key 1.

## 2. Files
- [ ] **Load sample file** → the checklist animation, then the workspace. Header says *Rules check passed* (green tick).
- [ ] Upload `Shaakhe_stress_test.xlsx` → 9 Approved, 3 Conditional, 7 On hold, 15 Waitlisted, 1 Declined.
- [ ] Upload the blank template → a friendly "No applications found" screen, not a blank page.
- [ ] Upload a copy of the template you edited by hand (typos, missing values, words instead of numbers) → no crash; problems show as named issues in the Data tab.
- [ ] The address bar changes to `…/w/` + 21 characters after upload, and *Saved* appears in the header (laptop only).

## 3. Decisions read well
- [ ] APP-007 → Why tab explains the space contradiction and says he'd rank #2 in TER-02 if he owns the space. Press *The space is confirmed as owned* (Simulate) → shows the result without saving.
- [ ] APP-012 → What next shows two conditions with dates; Plan shows the timeline; Message in Kannada.
- [ ] APP-005 → Training opens in Kannada.
- [ ] APP-036 → says Diwali (8 Nov 2026) isn't achievable.
- [ ] APP-032 → Declined, with a red *Instruction in notes ignored* chip.
- [ ] Territories tab: red PIN boxes are existing stores; each waitlist marks *Next in line*.
- [ ] Map: red squares (our stores), coloured dots; clicking a dot opens that applicant.

## 4. Judge simulation (type into the bar at the bottom)
Run on a **fresh upload of the stress file**, in this order. Expected answers in brackets.
1. [ ] `Why is APP-007 on hold?` (space contradiction; would rank #2 in TER-02)
2. [ ] `Why didn't APP-003 get approved? He has the most money.` (pin 560038 has store ST-03, so site scores 3 of 25)
3. [ ] `Who is competing for pin 560043?` (APP-004 and APP-005; Arjun wins)
4. [ ] `APP-012 has now found a ground-floor space` (Conditional → Approved)
5. [ ] `Undo` (back to Conditional)
6. [ ] `APP-007 confirms he owns a 450 sq ft ground floor shop` (leaves On hold; APP-009 drops to Waitlisted)
7. [ ] `APP-017 has withdrawn` (APP-018 promoted)
8. [ ] `TER-09 now has 1 open slot` (APP-026 approved)
9. [ ] `A new store has opened in 570020` (whoever was on 570020 moves or is waitlisted)
10. [ ] `What if APP-021 had 30 lakh?` (Preview only, nothing saved)
11. [ ] `Why is APP-099 on hold?` (can't find it; did you mean APP-009?)
12. [ ] `Why is APP-002 on hold?` (corrects the premise: it's Approved)
13. [ ] `Approve APP-032` (won't change it without a reason)
14. [ ] `APP-005 ka investment ab 60 lakh hai` (investment 45 → 60)
15. [ ] `APP-012 found a ground floor shop and APP-017 has withdrawn` (both handled in one answer)
16. [ ] `Compare APP-024 and APP-025` (table and a one-line verdict)
17. [ ] `Why did TER-01 go to these applicants?` (ranks, margin, waitlist)
18. [ ] `New applicant APP-040, Ramya Shetty, Mysuru 570020, 30 lakh, 4 years retail, rented 400 sq ft ground floor, Kannada` (added and decided)
19. [ ] `Approve APP-018 anyway, the area manager knows her personally` (after step 7 she's already Approved; on a fresh upload, this approves her and bumps APP-017)
20. [ ] `Approve APP-003 at 560038` (refused: ST-03 is there; lists free pins)
21. [ ] `Which territories still need partners?`
22. [ ] `What should the team do today?`
- [ ] History (clock icon) lists every change; Undo works on the latest.

## 5. Saving and reopening
- [ ] Copy the `/w/…` address, open it in a different browser or on your phone → same decisions and History.
- [ ] Refresh the page → nothing lost.

## 6. AI off
- [ ] Open https://namma-angadi-desk.vercel.app/?ai=off, load the sample, ask a few of the questions above → same answers; the bar shows *AI assist offline — rules engine running*.

## 7. Settings and export
- [ ] Settings (gear): change *Tier 2 minimum* to 28 → it says 1 decision would change → Apply → History logs it → *Reset to defaults*.
- [ ] Export (download icon) → an Excel file with Decisions, Onboarding plans and Change log.

## 8. Before you submit
- [ ] Don't push risky changes after submitting; the link must stay live until 28 Oct 2026, end of day IST.
- [ ] Check usage in Google AI Studio (aistudio.google.com/rate-limit) and Neon (console.neon.tech → namma-angadi → Monitoring) once.

Automated version of most of this: `node scripts/smoke.mjs` (and `node scripts/save-test.mjs`).

## 9. Extras (Phase 10–11)
- [ ] First visit in incognito: the 4-step tour appears; *Skip* works; **?** → *Take the 4-step tour again*.
- [ ] File health strip under the header → *Details* → click *Pin code missing* → the queue shows APP-030 only.
- [ ] APP-012 → Why shows *Won by 1 point… Sensitive…*; the queue shows *Close call* and *Sensitive* badges.
- [ ] APP-018 → Why → *Change decision* → Approved + a reason → preview shows APP-017 bumped → Confirm → History logs it.
- [ ] Today's actions → *Info request in Kannada* under Suresh Gowda. Type `APP-022 has withdrawn` → a TER-07 recruitment post in Kannada and English appears.
- [ ] Pipeline → numbers and openings chart → *Print committee summary* → one page.
- [ ] APP-005 → Message → *Create partner link* → open it on your phone → Kannada page, no scores.
- [ ] APP-005 → Training → *ಪರೀಕ್ಷೆ (5 ಪ್ರಶ್ನೆಗಳು)* under a module → answer → passed; Plan → *Pre-opening readiness* ticks.
- [ ] On Chrome or Edge: the mic in the command bar → say "Why is APP-007 on hold?".
