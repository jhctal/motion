import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ChartLineIcon, PlusIcon } from "lucide-react";
import PageWrapper from "../../ui/page-wrapper/page-wrapper";
import {
  useBodyMeasurements,
  useDeleteBodyMeasurement,
  type BodyMeasurement,
} from "../../api/body-measurements/use-body-measurements";
import useUserProfile from "../../api/user/use-user-profile";
import Button from "../../ui/button/button";
import { Skeleton } from "../../ui/widgets/widget-card";
import { ScaleSceneArt } from "../../ui/widgets/art/scale-scenes";
import { SCALE_SCENES, pickDaily } from "../../ui/widgets/art/daily";
import { LogWeightModal } from "../../ui/weight/log-weight-modal";
import { TimeSeriesChart } from "../../ui/charts/time-series-chart";
import { EntryHistory } from "../../ui/measurements/entry-history";
import { WeightStats } from "../../ui/weight/weight-stats";
import { formatNumber, formatRelativeDay } from "../../utils/format-date";
import { toWeighIns, trendChange, type WeightUnit } from "../../utils/weight";

export const Route = createFileRoute("/weight/")({
  component: RouteComponent,
});

const fmt = (v: number) => formatNumber(v, { maximumFractionDigits: 1 });

// The day's scene (scale, tape measure or water bottle) on a soft glow
function SceneArt({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 240 180"
      aria-hidden="true"
      className={className}
      overflow="visible"
    >
      <circle
        cx="120"
        cy="100"
        r="78"
        className="fill-orange-200/50 dark:fill-orange-500/10"
      />
      <ScaleSceneArt scene={pickDaily(SCALE_SCENES)} />
    </svg>
  );
}

export function RouteComponent() {
  const { data: entries = [], isLoading } = useBodyMeasurements({
    measurementType: "weight",
    // the whole history, for the "All" chart and the list
    limit: 1000,
  });
  const { data: profile } = useUserProfile();
  const deleteEntry = useDeleteBodyMeasurement();
  const [logOpen, setLogOpen] = useState(false);
  const [editing, setEditing] = useState<BodyMeasurement | null>(null);

  // show everything in the user's preferred unit, whatever it was logged in
  const unit: WeightUnit =
    profile?.preferences?.units ??
    (entries[0]?.unit === "lbs" ? "lbs" : "kg");
  const weighIns = toWeighIns(entries, unit);
  const latest = weighIns[weighIns.length - 1];
  const weekChange = trendChange(weighIns, 7);
  const isEmpty = !isLoading && entries.length === 0;

  return (
    <PageWrapper>
      <div className="flex flex-col gap-4 w-full max-w-6xl">
        {isEmpty ? (
          <>
            <h1 className="font-semibold text-xl">Weight</h1>
            <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-gray-300 px-6 py-12 text-center dark:border-zinc-700">
              <SceneArt className="w-56 max-w-full h-auto" />
              <div className="flex flex-col gap-1 max-w-sm">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                  No weigh-ins yet
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Weigh in regularly, ideally at the same time each morning, and
                  you'll see your 7-day average and where it's heading.
                </p>
              </div>
              <Button className="gap-1.5" onClick={() => setLogOpen(true)}>
                <PlusIcon size={16} aria-hidden="true" />
                Log weight
              </Button>
            </div>
          </>
        ) : (
          <>
            <section className="relative overflow-hidden rounded-xl border border-orange-100 bg-gradient-to-br from-orange-50 via-amber-50/60 to-white dark:border-zinc-800 dark:from-orange-500/10 dark:via-zinc-900 dark:to-zinc-900">
              <div className="relative z-10 flex flex-col gap-4 p-6 sm:max-w-[60%]">
                <div className="flex flex-col gap-1">
                  <h1 className="font-semibold text-2xl text-gray-900 dark:text-white">
                    Weight
                  </h1>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    The trend matters more than today's number.
                  </p>
                </div>

                {isLoading ? (
                  <Skeleton className="h-14 w-48" />
                ) : (
                  latest && (
                    <div className="flex flex-col gap-1">
                      <p className="text-5xl font-semibold tracking-tight tabular-nums text-gray-900 dark:text-white">
                        {fmt(latest.value)}
                        <span className="ml-2 text-xl font-medium text-gray-400 dark:text-gray-500">
                          {unit}
                        </span>
                      </p>
                      <p className="text-sm text-gray-700 dark:text-gray-300">
                        <span className="first-letter:uppercase inline-block">
                          {formatRelativeDay(latest.date)}
                        </span>
                        {weekChange !== null && (
                          <>
                            {" · "}
                            {Math.abs(weekChange) < 0.05
                              ? "steady this week"
                              : `${weekChange > 0 ? "up" : "down"} ${fmt(Math.abs(weekChange))} ${unit} this week`}
                          </>
                        )}
                      </p>
                    </div>
                  )
                )}

                <Button
                  className="gap-1.5 w-fit"
                  onClick={() => setLogOpen(true)}
                >
                  <PlusIcon size={16} aria-hidden="true" />
                  Log weight
                </Button>
              </div>
              {/* sits behind the text on phones, beside it from sm up */}
              <SceneArt className="absolute -right-8 top-1/2 -translate-y-1/2 w-56 opacity-40 sm:opacity-100 sm:w-72 sm:right-4 lg:right-10" />
            </section>

            <WeightStats weighIns={weighIns} unit={unit} isLoading={isLoading} />

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
              <div className="lg:col-span-3">
                <TimeSeriesChart
                  title="Trend"
                  icon={ChartLineIcon}
                  points={weighIns.map((w) => ({
                    id: w.entry._id,
                    key: w.key,
                    date: w.date,
                    value: w.value,
                    line: w.trend,
                  }))}
                  unit={unit}
                  lineLabel="7-day average"
                  minPad={unit === "kg" ? 0.5 : 1}
                  isLoading={isLoading}
                  emptyText="Log another weigh-in to see your trend."
                />
              </div>
              {/* On desktop the list is taken out of flow so the chart alone
                  sets the row height; the list matches it and scrolls */}
              <div className="lg:col-span-2 lg:relative">
                <EntryHistory
                  className="max-h-[32rem] lg:max-h-none lg:absolute lg:inset-0"
                  points={weighIns}
                  unit={unit}
                  noun="weigh-in"
                  isLoading={isLoading}
                  onEdit={setEditing}
                  onDelete={(id, options) => deleteEntry.mutate(id, options)}
                  isDeleting={deleteEntry.isPending}
                />
              </div>
            </div>
          </>
        )}
      </div>

      <LogWeightModal
        open={logOpen}
        onClose={() => setLogOpen(false)}
        unit={unit}
        lastValue={latest?.value}
      />
      {/* keyed so the form starts from the chosen entry's values */}
      <LogWeightModal
        key={editing?._id}
        open={editing !== null}
        onClose={() => setEditing(null)}
        unit={unit}
        entry={editing ?? undefined}
      />
    </PageWrapper>
  );
}
