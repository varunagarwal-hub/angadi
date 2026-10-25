/**
 * The PIN box: six ruled boxes, like the PIN field printed on Indian envelopes.
 * Used only in the dossier header, map popups and the territory board (SPEC §10.1).
 */
type Size = "xs" | "sm" | "md" | "lg";

const DIM: Record<Size, { w: number; h: number; font: number; gap: number }> = {
  xs: { w: 11, h: 15, font: 10, gap: 1 },
  sm: { w: 15, h: 20, font: 12, gap: 2 },
  md: { w: 22, h: 28, font: 16, gap: 3 },
  lg: { w: 34, h: 44, font: 26, gap: 4 },
};

export function PinBox({
  pin,
  size = "md",
  color = "var(--ink)",
  fill,
  dashed = false,
  striped = false,
  label,
}: {
  pin?: string | null;
  size?: Size;
  color?: string;
  fill?: string;
  dashed?: boolean;
  striped?: boolean;
  label?: string;
}) {
  const d = DIM[size];
  const digits = (pin ?? "").replace(/\D/g, "").slice(0, 6).padEnd(6, " ").split("");
  return (
    <span
      className="inline-flex align-middle"
      style={{ gap: d.gap }}
      role="img"
      aria-label={label ?? (pin ? `Pin code ${pin}` : "Empty pin code")}
    >
      {digits.map((ch, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="inline-flex items-end justify-center font-display tabular"
          style={{
            width: d.w,
            height: d.h,
            fontSize: d.font,
            lineHeight: 1,
            paddingBottom: Math.max(1, Math.round(d.h * 0.12)),
            fontWeight: 600,
            color,
            borderRadius: 2,
            border: `1px ${dashed ? "dashed" : "solid"} ${color}`,
            background: striped
              ? `repeating-linear-gradient(135deg, transparent 0 3px, ${fill ?? "rgba(0,0,0,0.08)"} 3px 5px)`
              : fill ?? "transparent",
          }}
        >
          {ch.trim()}
        </span>
      ))}
    </span>
  );
}
