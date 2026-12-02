import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import cn from "../../utils/cn";
import { formatNumber, formatRelativeDay } from "../../utils/format-date";
import { unitLabel, type MeasurementUnit, type Point } from "../../utils/measurements";

const fmt = (v: number) => formatNumber(v, { maximumFractionDigits: 1 });

// Last few points as a tiny line; scaled to its own range so small changes show
function Sparkline({ points }: { points: Point[] }) {
  const recent = points.slice(-12);
  if (recent.length < 2) return <div className="h-8" />;
  const values = recent.map((p) => p.value);
  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const d = recent
    .map(
      (p, i) =>
        `${i ? "L" : "M"}${(i / (recent.length - 1)) * 100},${28 - ((p.value - min) / range) * 24}`,
    )
    .join("");
  return (
    <svg
      viewBox="0 0 100 32"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="h-8 w-full overflow-visible"
    >
      <path
        d={d}
        fill="none"
        className="stroke-orange-500"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

// One body part in the overview grid; selecting it shows its chart and
// history below
export function PartCard({
  label,
  points,
  unit,
  selected,
  onSelect,
}: {
  label: string;
  points: Point[];
  unit: MeasurementUnit;
  selected: boolean;
  onSelect: () => void;
}) {
  const latest = points[points.length - 1];
  const change = latest?.change ?? null;

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "flex flex-col gap-2 rounded-xl border p-4 text-left shadow-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500",
        selected
          ? "border-orange-500 bg-orange-50/60 dark:border-orange-500/70 dark:bg-orange-500/10"
          : "border-gray-200 bg-white hover:border-orange-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-orange-500/50",
      )}
    >
      <span className="text-sm font-medium text-gray-600 dark:text-gray-300">
        {label}
      </span>

      {latest ? (
        <>
          <span className="flex items-baseline gap-2 flex-wrap">
            <span className="text-2xl font-semibold tracking-tight tabular-nums text-gray-900 dark:text-white">
              {fmt(latest.value)}
              <span className="ml-1 text-sm font-medium text-gray-400">
                {unitLabel(unit)}
              </span>
            </span>
            {change !== null && Math.abs(change) >= 0.05 && (
              // neutral colour: whether up or down is good depends on the part
              <span className="inline-flex items-center gap-0.5 text-xs font-medium tabular-nums text-gray-600 dark:text-gray-300">
                {change > 0 ? (
                  <ArrowUpIcon size={12} aria-label="Up" />
                ) : (
                  <ArrowDownIcon size={12} aria-label="Down" />
                )}
                {fmt(Math.abs(change))}
              </span>
            )}
          </span>
          <Sparkline points={points} />
          <span className="text-xs text-gray-500 dark:text-gray-400 first-letter:uppercase">
            {formatRelativeDay(latest.date)}
          </span>
        </>
      ) : (
        <>
          <span className="text-2xl font-semibold text-gray-300 dark:text-zinc-600">
            –
          </span>
          <div className="h-8" />
          <span className="text-xs text-gray-400 dark:text-gray-500">
            Not logged yet
          </span>
        </>
      )}
    </button>
  );
}
