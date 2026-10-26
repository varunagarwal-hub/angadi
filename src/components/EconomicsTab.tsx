import type { Decision } from "../engine/types";
import { SectionTitle } from "./ui";

const SPLIT_COLORS = ["var(--approved)", "var(--waitlist)", "var(--conditional)", "var(--hold)", "var(--declined)"];
const lakh = (n: number) => `₹${n % 1 ? n.toFixed(1) : n} lakh`;

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-panel border border-rule bg-paper px-3 py-2.5 min-w-0">
      <p className="text-xs text-ink-2">{label}</p>
      <p className="font-display text-lg font-semibold text-ink tabular mt-0.5 whitespace-nowrap">{value}</p>
      <p className="text-xs text-ink-2 mt-0.5">{note}</p>
    </div>
  );
}

/** The money side of one application. Every number comes from Settings, none from AI. */
export function EconomicsTab({ d }: { d: Decision }) {
  const e = d.economics;
  if (!e) {
    return <p className="text-sm text-ink-2 max-w-[60ch]">We can't estimate the economics because {d.name}'s city isn't in one of our tiers. Fix the city in the Data tab and the numbers appear here.</p>;
  }
  const short = e.gapToMinimumLakh !== null && e.gapToMinimumLakh < 0;
  return (
    <div className="space-y-6 max-w-[72ch]">
      <div className="grid grid-cols-3 gap-2">
        <Tile label="Project cost" value={lakh(e.projectCostLakh)} note={`Typical Tier ${e.tier} store`} />
        <Tile label="Partner earns a month" value={lakh(e.partnerMonthlyLakh)} note={`${e.marginPct}% of ${lakh(e.monthlySalesLakh)} sales`} />
        <Tile label="Payback" value={`${e.paybackMonths} months`} note={e.investmentLakh ? `On ${lakh(e.investmentLakh)} invested` : "On the project cost"} />
      </div>

      <section>
        <SectionTitle>Where the {lakh(e.projectCostLakh)} goes</SectionTitle>
        <div className="flex h-3 rounded-full overflow-hidden bg-rule" aria-hidden="true">
          {e.split.map((s, i) => (
            <div key={s.label} style={{ width: `${(s.lakh / e.projectCostLakh) * 100}%`, background: SPLIT_COLORS[i] }} className="h-full border-r-2 border-surface last:border-r-0" />
          ))}
        </div>
        <ul className="mt-2 grid grid-cols-1 gap-y-1 text-sm">
          {e.split.map((s, i) => (
            <li key={s.label} className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: SPLIT_COLORS[i] }} aria-hidden="true" />
              <span className="text-ink-2">{s.label}</span>
              <span className="ml-auto tabular text-ink font-medium">{lakh(s.lakh)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <SectionTitle>Can {d.name.split(" ")[0]} fund it?</SectionTitle>
        {e.investmentLakh === null ? (
          <p className="text-sm">No investment figure in the sheet. The Tier {e.tier} minimum is {lakh(e.minimumLakh)}.</p>
        ) : (
          <p className="text-sm">
            Can invest <span className="font-semibold tabular">{lakh(e.investmentLakh)}</span> against a Tier {e.tier} minimum of {lakh(e.minimumLakh)}:{" "}
            <span className={`font-semibold ${short ? "text-declined" : "text-approved"}`}>
              {short ? `${lakh(-e.gapToMinimumLakh!)} short` : `${lakh(e.gapToMinimumLakh!)} above the minimum`}
            </span>
            .
          </p>
        )}
      </section>

      <section>
        <SectionTitle>A year of this store</SectionTitle>
        <ul className="text-sm space-y-1">
          <li className="flex"><span className="text-ink-2">Store sales</span><span className="ml-auto tabular font-medium">{lakh(e.brandSalesYearLakh)}</span></li>
          <li className="flex"><span className="text-ink-2">Partner's earnings</span><span className="ml-auto tabular font-medium">{lakh(e.partnerYearLakh)}</span></li>
          <li className="flex"><span className="text-ink-2">Brand royalty at {e.royaltyPct}%</span><span className="ml-auto tabular font-medium">{lakh(e.brandRoyaltyYearLakh)}</span></li>
        </ul>
      </section>

      <p className="text-xs text-ink-2">Estimates from our assumptions, not the applicant's books. Change sales, margins and capital in Settings.</p>
    </div>
  );
}
