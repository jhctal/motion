import {
  ArrowDownIcon,
  ArrowUpIcon,
  CalendarCheckIcon,
  MoveVerticalIcon,
  ScaleIcon,
  TrendingUpDownIcon,
} from "lucide-react";
import { formatDate, formatNumber } from "../../utils/format-date";
import {
  lastDays,
  trendChange,
  type WeighIn,
  type WeightUnit,
} from "../../utils/weight";
import { StatSkeleton, StatValue, WidgetCard } from "../widgets/widget-card";

const fmt = (v: number) => formatNumber(v, { maximumFractionDigits: 1 });

// Signed change with an arrow. Neutral colour: whether up or down is good
// depends on the goal, which the app doesn't know.
function Change({ value, unit }: { value: number; unit: string }) {
  const Icon = value > 0 ? ArrowUpIcon : ArrowDownIcon;
  return (
    <span className="inline-flex items-center gap-0.5 font-medium text-gray-700 dark:text-gray-200">
      {Math.abs(value) >= 0.05 && <Icon size={12} aria-hidden="true" />}
      <span className="sr-only">{value > 0 ? "up" : "down"} </span>
      {fmt(Math.abs(value))} {unit}
    </span>
  );
}

export function WeightStats({
  weighIns,
  unit,
  isLoading,
}: {
  weighIns: WeighIn[];
  unit: WeightUnit;
  isLoading: boolean;
}) {
  const latest = weighIns[weighIns.length - 1];
  const weekChange = trendChange(weighIns, 7);
  const monthChange = trendChange(weighIns, 30);

  const quarter = lastDays(weighIns, 90);
  const low = quarter.reduce<WeighIn | null>(
    (a, b) => (!a || b.value < a.value ? b : a),
    null,
  );
  const high = quarter.reduce<WeighIn | null>(
    (a, b) => (!a || b.value > a.value ? b : a),
    null,
  );

  const month = lastDays(weighIns, 30).length;
  const week = lastDays(weighIns, 7).length;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <WidgetCard title="7-day average" icon={ScaleIcon}>
        {isLoading ? (
          <StatSkeleton />
        ) : (
          <StatValue
            value={latest ? fmt(latest.trend) : "–"}
            unit={latest ? unit : undefined}
            detail={
              weekChange !== null ? (
                <span className="inline-flex items-center gap-1">
                  <Change value={weekChange} unit={unit} /> vs a week ago
                </span>
              ) : (
                "Smooths out day-to-day swings"
              )
            }
          />
        )}
      </WidgetCard>

      <WidgetCard title="30-day change" icon={TrendingUpDownIcon}>
        {isLoading ? (
          <StatSkeleton />
        ) : (
          <StatValue
            value={
              monthChange === null
                ? "–"
                : `${monthChange > 0 ? "+" : monthChange < 0 ? "−" : ""}${fmt(Math.abs(monthChange))}`
            }
            unit={monthChange === null ? undefined : unit}
            detail={
              monthChange === null
                ? "Needs a weigh-in from a month ago"
                : `About ${fmt(Math.abs(monthChange) / (30 / 7))} ${unit} a week, by the 7-day average`
            }
          />
        )}
      </WidgetCard>

      <WidgetCard title="90-day range" icon={MoveVerticalIcon}>
        {isLoading ? (
          <StatSkeleton />
        ) : (
          <StatValue
            value={low && high ? `${fmt(low.value)}–${fmt(high.value)}` : "–"}
            unit={low ? unit : undefined}
            detail={
              low && high && low !== high
                ? `Low ${formatDate(low.date, { day: "numeric", month: "short" })} · high ${formatDate(high.date, { day: "numeric", month: "short" })}`
                : "Lowest and highest weigh-ins"
            }
          />
        )}
      </WidgetCard>

      <WidgetCard title="Weigh-ins" icon={CalendarCheckIcon}>
        {isLoading ? (
          <StatSkeleton />
        ) : (
          <StatValue
            value={month}
            unit="in 30 days"
            detail={`${week} in the last 7 days`}
          />
        )}
      </WidgetCard>
    </div>
  );
}
