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
