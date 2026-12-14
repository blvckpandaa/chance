import type { CSSProperties } from "react";
import { fmtPct } from "../lib/format";
import Icon from "./Icon";

/** Every 5-year risk is drawn on one fixed 0–3% scale, so two dials compare honestly; 3% and above fill the ring. */
export const DIAL_SCALE = 3;

const OUTER = 46;
const INNER = 31;

function Ring({ r, value, width, className }: { r: number; value: number; width: number; className: string }) {
  const c = 2 * Math.PI * r;
  const share = Math.max(0, Math.min(value / DIAL_SCALE, 1));
  // a visible sliver even for very small values
  const shown = value > 0 ? Math.max(share, 0.02) : 0;
  return (
    <>
      <circle className="track" cx="60" cy="60" r={r} strokeWidth={width} />
      {shown > 0 && (
        <circle
          className={className}
          cx="60"
          cy="60"
          r={r}
          strokeWidth={width}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - shown)}
          style={{ ["--c" as string]: c }}
        />
      )}
    </>
  );
}

/**
 * The dome seen from above: the outer ring is the woman's own risk, the inner ring is
 * the average for her age. `level` colours the outer ring; "refer" and "none" show no numbers.
 */
export default function Dial({
  level,
  value,
  average,
  label,
  size,
}: {
  level: "low" | "medium" | "high" | "refer" | "none";
  value: number | null;
  average: number | null;
  label: string;
  size?: string;
}) {
  const numeric = value !== null && level !== "refer" && level !== "none";
  return (
    <div
      className={`dial ${level}`}
      role="img"
      aria-label={label}
      style={size ? ({ ["--dial" as string]: size } as CSSProperties) : undefined}
    >
      <svg viewBox="0 0 120 120">
        <Ring r={OUTER} value={numeric ? value : 0} width={13} className="you" />
        <Ring r={INNER} value={numeric && average !== null ? average : 0} width={8} className="avg" />
      </svg>
      <div className="center" aria-hidden="true">
        {numeric ? (
          <span className={fmtPct(value).length > 4 ? "figure long" : "figure"}>{fmtPct(value)}</span>
        ) : (
          <Icon name={level === "refer" ? "doctorVisit" : "question"} />
        )}
      </div>
    </div>
  );
}
