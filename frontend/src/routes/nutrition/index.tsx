import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PlusIcon, SaladIcon } from "lucide-react";
import PageWrapper from "../../ui/page-wrapper/page-wrapper";
import {
  useNutritionLogs,
  useDeleteNutritionLog,
  type NutritionLog,
} from "../../api/nutrition/use-nutrition-logs";
import useUserProfile from "../../api/user/use-user-profile";
import Button from "../../ui/button/button";
import { CountUp, Skeleton } from "../../ui/widgets/widget-card";
import { LogFoodModal } from "../../ui/nutrition/log-food-modal";
import { MacroBreakdown, MacroDonut } from "../../ui/nutrition/macros";
import { NutritionChart } from "../../ui/nutrition/nutrition-chart";
import { NutritionLogList } from "../../ui/nutrition/nutrition-log-list";
import { NutritionStats } from "../../ui/nutrition/nutrition-stats";
import { groupByDay, sumTotals } from "../../utils/nutrition";
import { addDays, localDateKey } from "../../utils/sleep";

export const Route = createFileRoute("/nutrition/")({
  component: RouteComponent,
});

// enough for the 1M chart plus the week-on-week comparison
const HISTORY_DAYS = 60;

export function RouteComponent() {
  const today = localDateKey(new Date());
  const { data: logs = [], isLoading } = useNutritionLogs({
    startDate: addDays(today, -(HISTORY_DAYS - 1)),
    limit: 1000,
  });
  const { data: profile } = useUserProfile();
  const deleteLog = useDeleteNutritionLog();
  const [logOpen, setLogOpen] = useState(false);
  const [editing, setEditing] = useState<NutritionLog | null>(null);

  const days = groupByDay(logs);
  const todayDay = days.get(today);
  const todayTotals = todayDay?.totals ?? sumTotals([]);
  const newestFirst = [...days.values()].reverse();
  const isEmpty = !isLoading && logs.length === 0;
  // protein per kg only makes sense when the weight is in kg
  const bodyWeightKg =
    profile?.weight && profile.preferences?.units !== "lbs"
      ? profile.weight
      : undefined;

  return (
    <PageWrapper>
      <div className="flex flex-col gap-4 w-full max-w-6xl">
        {isEmpty ? (
          <>
            <h1 className="font-semibold text-xl">Nutrition</h1>
            <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-gray-300 px-6 py-12 text-center dark:border-zinc-700">
              <span className="size-20 grid place-items-center rounded-full bg-orange-50 text-orange-500 dark:bg-orange-500/15 dark:text-orange-400">
                <SaladIcon size={36} aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1 max-w-sm">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                  No food logged yet
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Log your meals to see your daily calories, how much protein
                  you're getting and where your energy comes from.
                </p>
              </div>
              <Button className="gap-1.5" onClick={() => setLogOpen(true)}>
                <PlusIcon size={16} aria-hidden="true" />
                Log food
              </Button>
            </div>
          </>
        ) : (
          <>
            {/* Today */}
            <section className="relative overflow-hidden rounded-xl border border-orange-100 bg-gradient-to-br from-orange-50 via-amber-50/60 to-white dark:border-zinc-800 dark:from-orange-500/10 dark:via-zinc-900 dark:to-zinc-900">
              <div className="flex flex-col md:flex-row md:items-center gap-6 p-6">
                <div className="flex flex-col gap-4 md:flex-1">
                  <div className="flex flex-col gap-1">
                    <h1 className="font-semibold text-2xl text-gray-900 dark:text-white">
                      Nutrition
                    </h1>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      Fuel the work.
                    </p>
                  </div>
                  <p className="text-sm text-gray-700 dark:text-gray-300">
                    {isLoading
                      ? " "
                      : todayDay
                        ? `${todayDay.entries.length} ${todayDay.entries.length === 1 ? "entry" : "entries"} logged today`
                        : "Nothing logged today yet."}
                  </p>
                  <Button
                    className="gap-1.5 w-fit"
                    onClick={() => setLogOpen(true)}
                  >
                    <PlusIcon size={16} aria-hidden="true" />
                    Log food
                  </Button>
                </div>

                {/* today's calories in a ring split by macro, then the grams */}
                <div className="flex items-center gap-6 md:flex-[1.2]">
                  {isLoading ? (
                    <Skeleton className="size-36 shrink-0 rounded-full" />
                  ) : (
                    <MacroDonut totals={todayTotals} className="w-36 shrink-0">
                      <div className="flex flex-col">
                        <span className="text-2xl font-semibold tracking-tight tabular-nums text-gray-900 dark:text-white">
                          <CountUp value={todayTotals.calories} />
                        </span>
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          kcal today
                        </span>
                      </div>
                    </MacroDonut>
                  )}
                  <MacroBreakdown totals={todayTotals} className="flex-1 min-w-0" />
                </div>
              </div>
            </section>

            <NutritionStats
              days={days}
              bodyWeightKg={bodyWeightKg}
              isLoading={isLoading}
            />

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
              <div className="lg:col-span-3">
                <NutritionChart days={days} isLoading={isLoading} />
              </div>
              {/* On desktop the list is taken out of flow so the chart alone
                  sets the row height; the list matches it and scrolls */}
              <div className="lg:col-span-2 lg:relative">
                <NutritionLogList
                  className="max-h-[32rem] lg:max-h-none lg:absolute lg:inset-0"
                  days={newestFirst}
                  isLoading={isLoading}
                  onEdit={setEditing}
                  onDelete={(id, options) => deleteLog.mutate(id, options)}
                  isDeleting={deleteLog.isPending}
                />
              </div>
            </div>
          </>
        )}
      </div>

      <LogFoodModal open={logOpen} onClose={() => setLogOpen(false)} />
      {/* keyed so the form starts from the chosen log's values */}
      <LogFoodModal
        key={editing?._id}
        open={editing !== null}
        log={editing ?? undefined}
        onClose={() => setEditing(null)}
      />
    </PageWrapper>
  );
}
