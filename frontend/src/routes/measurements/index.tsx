import { useState } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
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
import { TimeSeriesChart } from "../../ui/charts/time-series-chart";
import { EntryHistory } from "../../ui/measurements/entry-history";
import { PartCard } from "../../ui/measurements/part-card";
import { LogMeasurementsModal } from "../../ui/measurements/log-measurements-modal";
import { EditMeasurementModal } from "../../ui/measurements/edit-measurement-modal";
import { formatRelativeDay } from "../../utils/format-date";
import {
  BODY_PARTS,
  bodyPart,
  displayUnit,
  groupByPart,
  toSeries,
  unitLabel,
  type BodyPart,
  type MeasurementUnit,
  type Point,
} from "../../utils/measurements";

export const Route = createFileRoute("/measurements/")({
  beforeLoad: async ({ location }) => {
    const user = localStorage.getItem("user");
    if (!user) {
      throw redirect({ to: "/auth", search: { redirect: location.href } });
    }
  },
  component: RouteComponent,
});

// A tape measure on a soft glow
function TapeArt({ className }: { className?: string }) {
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
      <ScaleSceneArt scene="tape" />
    </svg>
  );
}

export function RouteComponent() {
  const { data: entries = [], isLoading } = useBodyMeasurements({
    // every type at once (weight is filtered out), the whole history
    limit: 2000,
  });
  const { data: profile } = useUserProfile();
  const deleteEntry = useDeleteBodyMeasurement();
  const [logOpen, setLogOpen] = useState(false);
  const [editing, setEditing] = useState<BodyMeasurement | null>(null);
  const [picked, setPicked] = useState<BodyPart | null>(null);

  // each part in the user's preferred unit, whatever it was logged in
  const prefs = profile?.preferences;
  const groups = groupByPart(entries);
  const series = new Map<BodyPart, { unit: MeasurementUnit; points: Point[] }>(
    BODY_PARTS.map((p) => {
      const unit = displayUnit(p.kind, prefs);
      return [p.type, { unit, points: toSeries(groups.get(p.type) ?? [], unit) }];
    }),
  );

  // the most recently measured part, to show first
  const latestOverall = [...series.entries()]
    .map(([type, s]) => ({ type, last: s.points[s.points.length - 1] }))
    .filter((x) => x.last)
    .sort((a, b) => b.last!.key.localeCompare(a.last!.key))[0];
  const selected = picked ?? latestOverall?.type ?? "waist";
  const selectedSeries = series.get(selected)!;
  const selectedPart = bodyPart(selected);
  const lastDate = latestOverall?.last?.date;
  const measuredThatDay = lastDate
    ? [...series.values()].filter(
        (s) => s.points[s.points.length - 1]?.key === latestOverall.last!.key,
      ).length
    : 0;

  const latest = Object.fromEntries(
    [...series.entries()]
      .filter(([, s]) => s.points.length)
      .map(([type, s]) => [
        type,
        { value: s.points[s.points.length - 1].value, unit: s.unit },
      ]),
  );

  const isEmpty = !isLoading && groups.size === 0;

  return (
    <PageWrapper>
      <div className="flex flex-col gap-4 w-full max-w-6xl">
        {isEmpty ? (
          <>
            <h1 className="font-semibold text-xl">Measurements</h1>
            <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-gray-300 px-6 py-12 text-center dark:border-zinc-700">
              <TapeArt className="w-56 max-w-full h-auto" />
              <div className="flex flex-col gap-1 max-w-sm">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                  No measurements yet
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Measure your waist, arms and more every few weeks to see the
                  changes the scale misses, like building muscle while losing
                  fat.
                </p>
              </div>
              <Button className="gap-1.5" onClick={() => setLogOpen(true)}>
                <PlusIcon size={16} aria-hidden="true" />
                Log measurements
              </Button>
            </div>
          </>
        ) : (
          <>
            <section className="relative overflow-hidden rounded-xl border border-orange-100 bg-gradient-to-br from-orange-50 via-amber-50/60 to-white dark:border-zinc-800 dark:from-orange-500/10 dark:via-zinc-900 dark:to-zinc-900">
              <div className="relative z-10 flex flex-col gap-4 p-6 sm:max-w-[60%]">
                <div className="flex flex-col gap-1">
                  <h1 className="font-semibold text-2xl text-gray-900 dark:text-white">
                    Measurements
                  </h1>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    What the scale can't show you.
                  </p>
                </div>
                <p className="text-sm text-gray-700 dark:text-gray-300">
                  {isLoading ? (
                    " "
                  ) : lastDate ? (
                    <>
                      Last measured{" "}
                      <span className="font-semibold text-gray-900 dark:text-white">
                        {formatRelativeDay(lastDate)}
                      </span>
                      {" · "}
                      {measuredThatDay}{" "}
                      {measuredThatDay === 1 ? "measurement" : "measurements"}
                    </>
                  ) : null}
                </p>
                <Button
                  className="gap-1.5 w-fit"
                  onClick={() => setLogOpen(true)}
                >
                  <PlusIcon size={16} aria-hidden="true" />
                  Log measurements
                </Button>
              </div>
              {/* sits behind the text on phones, beside it from sm up */}
              <TapeArt className="absolute -right-8 top-1/2 -translate-y-1/2 w-56 opacity-40 sm:opacity-100 sm:w-72 sm:right-4 lg:right-10" />
            </section>

            {/* every part at a glance; pick one for its chart and history */}
            <div
              role="group"
              aria-label="Body parts"
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3"
            >
              {isLoading
                ? BODY_PARTS.map((p) => (
                    <Skeleton key={p.type} className="h-36 rounded-xl" />
                  ))
                : BODY_PARTS.map((p) => (
                    <PartCard
                      key={p.type}
                      label={p.label}
                      points={series.get(p.type)!.points}
                      unit={series.get(p.type)!.unit}
                      selected={p.type === selected}
                      onSelect={() => setPicked(p.type)}
                    />
                  ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
              <div className="lg:col-span-3">
                <TimeSeriesChart
                  // keyed so the hover state resets between parts
                  key={selected}
                  title={selectedPart.label}
                  icon={ChartLineIcon}
                  points={selectedSeries.points.map((p) => ({
                    id: p.entry._id,
                    key: p.key,
                    date: p.date,
                    value: p.value,
                  }))}
                  unit={unitLabel(selectedSeries.unit)}
                  isLoading={isLoading}
                  emptyText={`Log another ${selectedPart.label.toLowerCase()} measurement to see how it's changing.`}
                />
              </div>
              {/* On desktop the list is taken out of flow so the chart alone
                  sets the row height; the list matches it and scrolls */}
              <div className="lg:col-span-2 lg:relative">
                <EntryHistory
                  className="max-h-[32rem] lg:max-h-none lg:absolute lg:inset-0"
                  title={`${selectedPart.label} history`}
                  points={selectedSeries.points}
                  unit={unitLabel(selectedSeries.unit)}
                  noun={`${selectedPart.label.toLowerCase()} measurement`}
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

      <LogMeasurementsModal
        open={logOpen}
        onClose={() => setLogOpen(false)}
        lengthUnit={displayUnit("length", prefs) as "cm" | "inches"}
        massUnit={displayUnit("mass", prefs) as "kg" | "lbs"}
        latest={latest}
        initialPart={isEmpty ? undefined : selected}
      />
      {/* keyed so the form starts from the chosen entry's values */}
      <EditMeasurementModal
        key={editing?._id}
        entry={editing}
        onClose={() => setEditing(null)}
      />
    </PageWrapper>
  );
}
