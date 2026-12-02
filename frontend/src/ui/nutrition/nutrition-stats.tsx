import {
  ArrowDownIcon,
  ArrowUpIcon,
  CalendarCheckIcon,
  DrumstickIcon,
  FlameIcon,
  PieChartIcon,
} from "lucide-react";
import { formatNumber } from "../../utils/format-date";
import {
  dailyAverage,
  loggedStreak,
  macroSplit,
  MACROS,
  type Day,
} from "../../utils/nutrition";
import { addDays, localDateKey } from "../../utils/sleep";
import { StatSkeleton, StatValue, WidgetCard } from "../widgets/widget-card";
import { MacroStrip } from "./macros";
import { MACRO_STYLES } from "./styles";

// Up/down arrow with the change; green when it's the good direction. Leave
// goodWhenUp out when neither is better (e.g. calories, with no goal set).
function Change({
  value,
  unit = "",
  goodWhenUp,
}: {
  value: number;
  unit?: string;
  goodWhenUp?: boolean;
}) {
  const up = value > 0;
  const good = goodWhenUp !== undefined && up === goodWhenUp;
  const Icon = up ? ArrowUpIcon : ArrowDownIcon;
  return (
    <span
      className={
        good
          ? "inline-flex items-center text-green-600 dark:text-green-400"
          : "inline-flex items-center text-gray-600 dark:text-gray-300"
      }
    >
      <Icon size={12} aria-hidden="true" />
      <span className="sr-only">{up ? "up" : "down"} </span>
      {formatNumber(Math.abs(value))}
      {unit}
    </span>
  );
}

export function NutritionStats({
  days,
  bodyWeightKg,
  isLoading,
}: {
  days: Map<string, Day>;
  // for protein per kg, when the profile has a weight
  bodyWeightKg?: number;
  isLoading: boolean;
}) {
  const today = localDateKey(new Date());
  const week = dailyAverage(days, today, 7);
  const previous = dailyAverage(days, addDays(today, -7), 7);
  const loggedThisWeek = Array.from({ length: 7 }, (_, i) =>
    days.has(addDays(today, -i)),
  ).filter(Boolean).length;
  const streak = loggedStreak(days);
  const split = week ? macroSplit(week) : null;
  const proteinPerKg =
    week && bodyWeightKg ? week.protein / bodyWeightKg : null;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <WidgetCard title="Average calories" icon={FlameIcon}>
        {isLoading ? (
          <StatSkeleton />
        ) : (
          <StatValue
            value={week ? week.calories : "–"}
            unit={week ? "kcal" : undefined}
            detail={
              !week ? (
                "Nothing logged in the last 7 days"
              ) : previous && week.calories !== previous.calories ? (
                <span className="inline-flex items-center gap-1">
                  <Change value={week.calories - previous.calories} />
                  vs the week before
                </span>
              ) : (
                "Daily, last 7 days"
              )
            }
          />
        )}
      </WidgetCard>

      <WidgetCard title="Average protein" icon={DrumstickIcon}>
        {isLoading ? (
          <StatSkeleton />
        ) : (
          <StatValue
            value={week ? week.protein : "–"}
            unit={week ? "g" : undefined}
            detail={
              !week ? (
                "Nothing logged in the last 7 days"
              ) : (
                <span className="inline-flex flex-wrap items-center gap-1">
                  {proteinPerKg !== null && (
                    <span className="font-medium text-gray-700 dark:text-gray-200">
                      {formatNumber(proteinPerKg, { maximumFractionDigits: 1 })}{" "}
                      g/kg ·
                    </span>
                  )}
                  {previous && week.protein !== previous.protein ? (
                    <>
                      <Change
                        value={week.protein - previous.protein}
                        unit="g"
                        goodWhenUp
                      />
                      vs the week before
                    </>
                  ) : (
                    "Daily, last 7 days"
                  )}
                </span>
              )
            }
          />
        )}
      </WidgetCard>

      <WidgetCard title="Macro split" icon={PieChartIcon}>
        {isLoading ? (
          <StatSkeleton />
        ) : split && MACROS.some((m) => split[m] > 0) ? (
          <div className="mt-auto flex flex-col gap-2.5">
            <p className="flex items-baseline gap-3 text-2xl font-semibold tracking-tight tabular-nums">
              {MACROS.map((m) => (
                <span key={m} className={MACRO_STYLES[m].text}>
                  {split[m]}
                  <span className="text-sm font-medium">%</span>
                  <span className="sr-only"> {MACRO_STYLES[m].label}</span>
                </span>
              ))}
            </p>
            <MacroStrip totals={week!} className="h-2" />
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Protein · carbs · fat, by calories
            </p>
          </div>
        ) : (
          <StatValue value="–" detail="Add macros to see the split" />
        )}
      </WidgetCard>

      <WidgetCard title="Logging streak" icon={CalendarCheckIcon}>
        {isLoading ? (
          <StatSkeleton />
        ) : (
          <StatValue
            value={streak}
            unit={streak === 1 ? "day" : "days"}
            detail={`${loggedThisWeek} of the last 7 days logged`}
          />
        )}
      </WidgetCard>
    </div>
  );
}
