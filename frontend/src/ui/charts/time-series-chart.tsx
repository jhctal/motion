import { useState, type ComponentType } from "react";
import { formatDate, formatNumber } from "../../utils/format-date";
import { addDays, keyToDate, localDateKey } from "../../utils/sleep";
import { SegmentedControl, Skeleton, WidgetCard } from "../widgets/widget-card";

const PERIODS = [
  { label: "1M", value: "30" },
  { label: "3M", value: "90" },
  { label: "6M", value: "180" },
  { label: "1Y", value: "365" },
  { label: "All", value: "all" },
] as const;

type Period = (typeof PERIODS)[number]["value"];

export type SeriesPoint = {
  id: string;
  key: string; // "YYYY-MM-DD"
  date: Date;
  value: number;
  // a smoothed value to draw as the line instead of joining the points,
  // e.g. a 7-day average
  line?: number;
};

// Plot drawn in a fixed viewBox and stretched to fit; lines use a
// non-scaling stroke so they stay crisp. Dots, crosshair and labels are HTML
// positioned in percentages so they never stretch.
const W = 600;
const H = 200;

// Round tick values for the y axis: 3–5 lines on a 0.5/1/2/5/10 step
function yTicks(lo: number, hi: number) {
  const steps = [0.5, 1, 2, 5, 10, 20, 50];
  const step = steps.find((s) => (hi - lo) / s <= 4) ?? 100;
  const ticks: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) ticks.push(t);
  return ticks;
}

// Values over real time (irregular entries are spaced by date), with a
// period picker. With `line` on the points, each entry is a faint dot and
// the line is the smoothed value; without it, the line joins the entries.
export function TimeSeriesChart({
  title,
  icon,
  points: allPoints,
  unit,
  lineLabel,
  minPad = 0.5,
  isLoading,
  emptyText = "Log another entry to see the trend.",
}: {
  title: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  // oldest first
  points: SeriesPoint[];
  unit: string;
  // what the line is, when it's smoothed, e.g. "7-day average"
  lineLabel?: string;
  // least padding above and below the data, in the unit
  minPad?: number;
  isLoading: boolean;
  emptyText?: string;
}) {
  const [period, setPeriod] = useState<Period>("90");
  const [active, setActive] = useState<number | null>(null);

  const today = localDateKey(new Date());
  const startKey =
    period === "all"
      ? (allPoints[0]?.key ?? today)
      : addDays(today, -(Number(period) - 1));
  const points = allPoints.filter((p) => p.key >= startKey);
  const smoothed = points.some((p) => p.line !== undefined);
  const lineOf = (p: SeriesPoint) => p.line ?? p.value;

  const start = keyToDate(startKey).getTime();
  const end = keyToDate(today).getTime();
  const span = Math.max(end - start, 86_400_000);
  const xPct = (p: SeriesPoint) => ((p.date.getTime() - start) / span) * 100;

  const values = points.flatMap((p) => [p.value, lineOf(p)]);
  const min = Math.min(...values);
  const max = Math.max(...values);
  // breathing room so nothing touches the top or bottom
  const pad = Math.max((max - min) * 0.15, minPad);
  const lo = min - pad;
  const hi = max + pad;
  const yPct = (v: number) => 100 - ((v - lo) / (hi - lo)) * 100;
  const ticks = points.length ? yTicks(lo, hi) : [];

  const line = points
    .map(
      (p, i) =>
        `${i ? "L" : "M"}${(xPct(p) / 100) * W},${(yPct(lineOf(p)) / 100) * H}`,
    )
    .join("");
  const area =
    points.length > 1
      ? `${line}L${(xPct(points[points.length - 1]) / 100) * W},${H}L${(xPct(points[0]) / 100) * W},${H}Z`
      : "";

  const last = points.length - 1;
  const shown = active ?? last;

  // nearest entry to the pointer, by date
  function handlePointer(e: React.PointerEvent<HTMLDivElement>) {
    if (!points.length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
    let best = 0;
    points.forEach((p, i) => {
      if (
        Math.abs(xPct(p) / 100 - frac) <
        Math.abs(xPct(points[best]) / 100 - frac)
      )
        best = i;
    });
    setActive(best);
  }

  const fmt = (v: number) => formatNumber(v, { maximumFractionDigits: 1 });
  // a few evenly spaced date labels along the bottom
  const xLabels = [0, 0.5, 1].map((f) => new Date(start + span * f));

  return (
    <WidgetCard
      title={title}
      icon={icon}
      action={
        <SegmentedControl
          label="Chart period"
          options={PERIODS}
          value={period}
          onChange={(p) => {
            setPeriod(p);
            setActive(null);
          }}
        />
      }
    >
      {isLoading ? (
        <Skeleton className="h-56 w-full" />
      ) : points.length < 2 ? (
        <div className="h-56 grid place-items-center rounded-lg border border-dashed border-gray-200 px-4 text-center text-sm text-gray-500 dark:border-zinc-700 dark:text-gray-400">
          {points.length === 0 ? "Nothing logged in this period." : emptyText}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <div className="flex gap-2">
              {/* Y axis labels */}
              <div className="relative w-9 shrink-0 text-right text-[10px] tabular-nums text-gray-400 dark:text-gray-500">
                {ticks.map((t) => (
                  <span
                    key={t}
                    className="absolute right-0 -translate-y-1/2"
                    style={{ top: `${yPct(t)}%` }}
                  >
                    {fmt(t)}
                  </span>
                ))}
              </div>

              <div
                className="relative h-56 flex-1 touch-none cursor-crosshair"
                onPointerMove={handlePointer}
                onPointerDown={handlePointer}
                onPointerLeave={() => setActive(null)}
                aria-hidden="true"
              >
                {/* Gridlines */}
                {ticks.map((t) => (
                  <div
                    key={t}
                    className="absolute inset-x-0 h-px bg-gray-100 dark:bg-zinc-800"
                    style={{ top: `${yPct(t)}%` }}
                  />
                ))}

                <svg
                  viewBox={`0 0 ${W} ${H}`}
                  preserveAspectRatio="none"
                  className="absolute inset-0 size-full overflow-visible"
                >
                  <path
                    d={area}
                    className="fill-orange-500"
                    fillOpacity={0.08}
                  />
                  <path
                    d={line}
                    fill="none"
                    className="stroke-orange-500"
                    strokeWidth={smoothed ? 2.5 : 2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>

                {/* Each entry: faint beside a smoothed line, solid on a plain one */}
                {points.map((p, i) => (
                  <span
                    key={p.id}
                    className={
                      i === shown
                        ? "absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-orange-500 ring-2 ring-white dark:ring-zinc-900"
                        : smoothed
                          ? "absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gray-400/70 dark:bg-zinc-500"
                          : "absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-orange-500"
                    }
                    style={{ left: `${xPct(p)}%`, top: `${yPct(p.value)}%` }}
                  />
                ))}

                {/* Crosshair */}
                {active !== null && (
                  <div
                    className="absolute inset-y-0 w-px bg-gray-300 dark:bg-zinc-600"
                    style={{ left: `${xPct(points[active])}%` }}
                  />
                )}

                {/* Tooltip */}
                {active !== null && (
                  <div
                    className="absolute -top-1 z-10 whitespace-nowrap rounded-md border border-gray-200 bg-white px-2 py-1 text-xs shadow-md dark:border-zinc-700 dark:bg-zinc-800"
                    style={{
                      left: `${xPct(points[active])}%`,
                      // keep the box inside the plot near the edges
                      transform: `translate(${xPct(points[active]) > 75 ? "-100%" : xPct(points[active]) < 25 ? "0" : "-50%"}, -100%)`,
                    }}
                  >
                    <p className="text-gray-500 dark:text-gray-400">
                      {formatDate(points[active].date, {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      })}
                    </p>
                    <p className="font-semibold tabular-nums text-gray-900 dark:text-white">
                      {fmt(points[active].value)} {unit}
                    </p>
                    {smoothed && lineLabel && (
                      <p className="tabular-nums text-orange-600 dark:text-orange-400">
                        {lineLabel} {fmt(lineOf(points[active]))}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* X axis */}
            <div className="flex justify-between pl-11 text-[10px] text-gray-400 dark:text-gray-500">
              {xLabels.map((d) => (
                <span key={d.getTime()}>
                  {formatDate(d, { day: "numeric", month: "short" })}
                </span>
              ))}
            </div>
          </div>

          {/* Legend: only needed when the line isn't just the entries */}
          {smoothed && lineLabel && (
            <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
              <li className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-4 rounded-full bg-orange-500" />
                {lineLabel}
              </li>
              <li className="inline-flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-gray-400/70 dark:bg-zinc-500" />
                Entry
              </li>
            </ul>
          )}

          {/* Same data for screen readers. sr-only goes on a wrapper: tables
              ignore overflow, so on the <table> itself the rows still take
              up space and stretch the page. */}
          <div className="sr-only">
            <table>
              <caption>{title}</caption>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Value ({unit})</th>
                  {smoothed && lineLabel && (
                    <th scope="col">
                      {lineLabel} ({unit})
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {points.map((p) => (
                  <tr key={p.id}>
                    <td>{formatDate(p.date)}</td>
                    <td>{fmt(p.value)}</td>
                    {smoothed && lineLabel && <td>{fmt(lineOf(p))}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </WidgetCard>
  );
}
