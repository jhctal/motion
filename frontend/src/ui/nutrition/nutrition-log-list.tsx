import { useState } from "react";
import { ListIcon, PencilIcon, Trash2Icon } from "lucide-react";
import type { NutritionLog } from "../../api/nutrition/use-nutrition-logs";
import cn from "../../utils/cn";
import { formatDate, formatNumber, formatRelativeDay } from "../../utils/format-date";
import { dayKey, type Day } from "../../utils/nutrition";
import { addDays, keyToDate, localDateKey } from "../../utils/sleep";
import ConfirmModal from "../modal/confirm-modal";
import { Skeleton, WidgetCard } from "../widgets/widget-card";
import { MacroChips, MacroStrip } from "./macros";
import { categoryIcon } from "./styles";

const iconButton =
  "size-9 shrink-0 grid place-items-center rounded-lg text-gray-400 transition-colors cursor-pointer";

// What to call an entry: its label, else its category, else "Entry"
const entryName = (log: NutritionLog) =>
  log.label || (log.category ? log.category : "Entry");

function EntryRow({
  log,
  onEdit,
  onDelete,
}: {
  log: NutritionLog;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const Icon = categoryIcon(log.category);
  const name = entryName(log);

  return (
    <li className="group flex items-center gap-3 py-2.5">
      <span
        className="size-9 shrink-0 grid place-items-center rounded-lg bg-orange-50 text-orange-500 dark:bg-orange-500/10 dark:text-orange-400"
        title={log.category}
      >
        <Icon size={17} aria-hidden="true" />
      </span>

      <div className="min-w-0 flex-1 flex flex-col gap-0.5">
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="truncate text-sm font-medium capitalize text-gray-900 dark:text-white">
            {name}
          </span>
          {log.label && log.category && (
            <span className="shrink-0 text-xs capitalize text-gray-400 dark:text-gray-500">
              {log.category}
            </span>
          )}
        </div>
        <MacroChips totals={log} />
        {log.notes && (
          <p className="truncate text-xs text-gray-500 dark:text-gray-400">
            {log.notes}
          </p>
        )}
      </div>

      <span className="shrink-0 text-sm font-semibold tabular-nums text-gray-900 dark:text-white">
        {formatNumber(log.calories)}
        <span className="ml-0.5 text-xs font-normal text-gray-400">kcal</span>
      </span>

      {/* always shown on touch screens; on hover/focus with a mouse */}
      <div className="flex shrink-0 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${name}`}
          className={cn(
            iconButton,
            "hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-zinc-800 dark:hover:text-gray-200",
          )}
        >
          <PencilIcon size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete ${name}`}
          className={cn(
            iconButton,
            "hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400",
          )}
        >
          <Trash2Icon size={15} aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}

// Logged food grouped by day, newest day first, with each day's totals
export function NutritionLogList({
  days,
  isLoading,
  onEdit,
  onDelete,
  isDeleting,
  className,
}: {
  days: Day[];
  isLoading: boolean;
  onEdit: (log: NutritionLog) => void;
  onDelete: (id: string, options: { onSuccess: () => void }) => void;
  isDeleting: boolean;
  className?: string;
}) {
  const [pendingDelete, setPendingDelete] = useState<NutritionLog | null>(
    null,
  );

  return (
    <WidgetCard title="Food log" icon={ListIcon} className={className}>
      {isLoading ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : days.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Nothing logged in the last 60 days.
        </p>
      ) : (
        <div className="-mx-5 -mb-5 flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 pb-2">
          {days.map((day) => {
            const date = keyToDate(day.key);
            const today = localDateKey(new Date());
            // "Today" / "Yesterday" up front; older days just show the date
            const recent = day.key === today || day.key === addDays(today, -1);
            const fullDate = formatDate(date, {
              weekday: "short",
              day: "numeric",
              month: "short",
            });
            return (
              <section key={day.key} aria-label={formatDate(date)}>
                {/* sticks while its entries scroll past */}
                <header className="sticky top-0 z-[1] -mx-5 flex flex-col gap-1.5 border-b border-gray-100 bg-white/95 px-5 py-2 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                      {recent ? (
                        <>
                          <span className="capitalize">
                            {formatRelativeDay(date)}
                          </span>
                          <span className="ml-2 text-xs font-normal text-gray-500 dark:text-gray-400">
                            {fullDate}
                          </span>
                        </>
                      ) : (
                        fullDate
                      )}
                    </h3>
                    <span className="text-sm font-semibold tabular-nums text-gray-900 dark:text-white">
                      {formatNumber(day.totals.calories)}
                      <span className="ml-0.5 text-xs font-normal text-gray-400">
                        kcal
                      </span>
                    </span>
                  </div>
                  <MacroStrip totals={day.totals} className="h-1" />
                </header>
                <ul className="divide-y divide-gray-100 dark:divide-zinc-800">
                  {day.entries.map((log) => (
                    <EntryRow
                      key={log._id}
                      log={log}
                      onEdit={() => onEdit(log)}
                      onDelete={() => setPendingDelete(log)}
                    />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        onConfirm={() =>
          pendingDelete &&
          onDelete(pendingDelete._id, {
            onSuccess: () => setPendingDelete(null),
          })
        }
        title={`Delete ${pendingDelete ? entryName(pendingDelete) : "entry"}?`}
        description={
          pendingDelete
            ? `${formatNumber(pendingDelete.calories)} kcal on ${formatDate(keyToDate(dayKey(pendingDelete)))}. This can't be undone.`
            : undefined
        }
        confirmLabel="Delete"
        destructive
        icon={Trash2Icon}
        isPending={isDeleting}
      />
    </WidgetCard>
  );
}
