import { useState } from "react";
import { ChartColumnIcon } from "lucide-react";
import cn from "../../utils/cn";
import { formatDate, formatNumber } from "../../utils/format-date";
import { KCAL_PER_GRAM, MACROS, type Day } from "../../utils/nutrition";
import { addDays, keyToDate, localDateKey } from "../../utils/sleep";
import { SegmentedControl, Skeleton, WidgetCard } from "../widgets/widget-card";
import { MacroChips } from "./macros";
import { MACRO_STYLES } from "./styles";

const PERIODS = [
  { label: "1W", value: "7" },
  { label: "2W", value: "14" },
  { label: "1M", value: "30" },
] as const;

type Period = (typeof PERIODS)[number]["value"];

// Round the axis up to a tidy step so gridlines land on round numbers
function axisMax(value: number) {
  const step = value > 3000 ? 1000 : 500;
  return Math.max(step * 2, Math.ceil((value * 1.1) / step) * step);
}

// One bar per day, oldest on the left, stacked by where the calories came
// from. Calories not covered by the logged macros are a grey cap, so the
// bar's height is always the day's total. Dashed line: the period average.
export function NutritionChart({
  days: byDay,
  isLoading,
}: {
  days: Map<string, Day>;
  isLoading: boolean;
}) {
  const [period, setPeriod] = useState<Period>("7");
  const [active, setActive] = useState<number | null>(null);

  const count = Number(period);
  const today = localDateKey(new Date());
  const days = Array.from({ length: count }, (_, i) => {
    const key = addDays(today, i - count + 1);
    const day = byDay.get(key);
    const segments = MACROS.map((m) => ({
      m,
      kcal: (day?.totals[m] ?? 0) * KCAL_PER_GRAM[m],
    }));
    const macroKcal = segments.reduce((sum, s) => sum + s.kcal, 0);
    const total = Math.max(day?.totals.calories ?? 0, macroKcal);
    return { key, day, segments, other: total - macroKcal, total };
  });

  const logged = days.filter((d) => d.day);
  const average = logged.length
    ? Math.round(logged.reduce((sum, d) => sum + d.total, 0) / logged.length)
    : null;

  const max = axisMax(Math.max(0, ...days.map((d) => d.total)));
  const pct = (kcal: number) => (kcal / max) * 100;
  const step = max > 6000 ? 2000 : max > 3000 ? 1000 : 500;
  const ticks = Array.from(
    { length: Math.floor(max / step) + 1 },
    (_, i) => i * step,
  );

  const shown = active !== null ? days[active] : null;

  return (
    <WidgetCard
      title="Daily calories"
      icon={ChartColumnIcon}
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
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <div className="flex gap-2">
              {/* Y axis labels */}
              <div className="relative w-9 shrink-0 text-right text-[10px] tabular-nums text-gray-400 dark:text-gray-500">
                {ticks.map((t) => (
                  <span
                    key={t}
                    className="absolute right-0 translate-y-1/2"
                    style={{ bottom: `${pct(t)}%` }}
                  >
                    {t >= 1000 ? `${t / 1000}k` : t}
                  </span>
                ))}
              </div>

              <div
                className="relative h-56 flex-1"
                onPointerLeave={() => setActive(null)}
                aria-hidden="true"
              >
                {/* Gridlines */}
                {ticks.map((t) => (
                  <div
                    key={t}
                    className="absolute inset-x-0 h-px bg-gray-100 dark:bg-zinc-800"
                    style={{ bottom: `${pct(t)}%` }}
                  />
                ))}

                {/* Average line */}
                {average !== null && (
                  <div
                    className="absolute inset-x-0 z-[1] border-t border-dashed border-gray-400/80 dark:border-gray-500/80"
                    style={{ bottom: `${pct(average)}%` }}
                  >
                    <span className="absolute right-0 -top-4 rounded bg-white/80 px-1 text-[10px] font-medium tabular-nums text-gray-500 dark:bg-zinc-900/80 dark:text-gray-400">
                      Avg {formatNumber(average)}
                    </span>
                  </div>
                )}

                {/* Bars */}
                <div
                  className={cn(
                    "absolute inset-0 flex items-end",
                    count > 14 ? "gap-0.5" : "gap-1.5",
                  )}
                >
                  {days.map(({ key, day, segments, other, total }, i) => (
                    <div
                      key={key}
                      className="relative h-full flex-1 flex items-end touch-none"
                      onPointerEnter={() => setActive(i)}
                      onPointerDown={() => setActive(i)}
                    >
                      {day && total > 0 ? (
                        <div
                          className={cn(
                            "w-full flex flex-col-reverse gap-px overflow-hidden rounded-t-md origin-bottom transition-[scale,opacity] duration-500 ease-out starting:scale-y-0 motion-reduce:transition-none",
                            active !== null && active !== i && "opacity-50",
                          )}
                          style={{ height: `${pct(total)}%` }}
                        >
                          {segments.map(({ m, kcal }) =>
                            kcal > 0 ? (
                              <div
                                key={m}
                                className={MACRO_STYLES[m].bar}
                                style={{ height: `${(kcal / total) * 100}%` }}
                              />
                            ) : null,
                          )}
                          {other > 0 && (
                            <div
                              className="bg-gray-300 dark:bg-zinc-600"
                              style={{ height: `${(other / total) * 100}%` }}
                            />
                          )}
                        </div>
                      ) : (
                        // nothing logged: a stub so the gap reads as "not logged"
                        <div className="w-full h-1 rounded-full bg-gray-100 dark:bg-zinc-800" />
                      )}
                    </div>
                  ))}
                </div>

                {/* Tooltip */}
                {shown && active !== null && (
                  <div
                    className="absolute top-0 z-10 whitespace-nowrap rounded-md border border-gray-200 bg-white px-2 py-1 text-xs shadow-md dark:border-zinc-700 dark:bg-zinc-800"
                    style={{
                      left: `${((active + 0.5) / count) * 100}%`,
                      // keep the box inside the plot near the edges
                      transform: `translateX(${active > count * 0.75 ? "-100%" : active < count * 0.25 ? "0" : "-50%"})`,
                    }}
                  >
                    <p className="text-gray-500 dark:text-gray-400">
                      {formatDate(keyToDate(shown.key), {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      })}
                    </p>
                    {shown.day ? (
                      <>
                        <p className="font-semibold tabular-nums text-gray-900 dark:text-white">
                          {formatNumber(shown.day.totals.calories)} kcal
                        </p>
                        <MacroChips totals={shown.day.totals} />
                      </>
                    ) : (
                      <p className="text-gray-900 dark:text-white">
                        Not logged
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* X axis */}
            <div className="flex pl-11 text-[10px] text-gray-400 dark:text-gray-500">
              {days.map(({ key }, i) => {
                const date = keyToDate(key);
                // short day names on 1W, initials on 2W; on 1M only every
                // 5th date, plus the last
                const label =
                  count <= 7
                    ? formatDate(date, { weekday: "short" })
                    : count <= 14
                      ? formatDate(date, { weekday: "narrow" })
                      : i % 5 === 0 || i === count - 1
                        ? formatDate(date, { day: "numeric" })
                        : "";
                return (
                  <span key={key} className="flex-1 text-center">
                    {label}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Legend */}
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
            {MACROS.map((m) => (
              <li key={m} className="inline-flex items-center gap-1.5">
                <span className={cn("size-2.5 rounded-sm", MACRO_STYLES[m].bar)} />
                {MACRO_STYLES[m].label}
              </li>
            ))}
            <li className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-gray-300 dark:bg-zinc-600" />
              Other
            </li>
          </ul>

          {/* the plot is hidden from screen readers; this sums it up */}
          <p className="sr-only">
            {average !== null
              ? `${logged.length} of the last ${count} days logged, averaging ${formatNumber(average)} kcal.`
              : `Nothing logged in the last ${count} days.`}
          </p>
        </div>
      )}
    </WidgetCard>
  );
}
