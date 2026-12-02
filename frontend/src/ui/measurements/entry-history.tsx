import { useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  HistoryIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import type { BodyMeasurement } from "../../api/body-measurements/use-body-measurements";
import cn from "../../utils/cn";
import { formatDate, formatNumber } from "../../utils/format-date";
import type { Point } from "../../utils/measurements";
import ConfirmModal from "../modal/confirm-modal";
import { Skeleton, WidgetCard } from "../widgets/widget-card";

const iconButton =
  "size-9 shrink-0 grid place-items-center rounded-lg text-gray-400 transition-colors cursor-pointer";

const fmt = (v: number) => formatNumber(v, { maximumFractionDigits: 1 });

function EntryRow({
  point,
  unit,
  noun,
  onEdit,
  onDelete,
}: {
  point: Point;
  unit: string;
  noun: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { entry, date, value, change } = point;
  const label = formatDate(date);
  const details = [entry.timeOfDay, entry.conditions].filter(Boolean);

  return (
    <li className="group flex items-center gap-4 py-3">
      {/* calendar-style date */}
      <div className="size-12 shrink-0 flex flex-col items-center justify-center rounded-lg bg-gray-50 dark:bg-zinc-800">
        <span className="text-[10px] font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
          {formatDate(date, { month: "short" })}
        </span>
        <span className="text-base font-semibold leading-none text-gray-900 dark:text-white">
          {formatDate(date, { day: "numeric" })}
        </span>
      </div>

      <div className="min-w-0 flex-1 flex flex-col gap-0.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-lg font-semibold tabular-nums text-gray-900 dark:text-white">
            {fmt(value)}
            <span className="ml-1 text-sm font-normal text-gray-400">
              {unit}
            </span>
          </span>
          {change !== null && Math.abs(change) >= 0.05 && (
            // neutral colour: whether up or down is good depends on the goal
            <span className="inline-flex items-center gap-0.5 rounded-md bg-gray-100 px-1.5 py-0.5 text-xs font-medium tabular-nums text-gray-700 dark:bg-zinc-800 dark:text-gray-300">
              {change > 0 ? (
                <ArrowUpIcon size={12} aria-label="Up" />
              ) : (
                <ArrowDownIcon size={12} aria-label="Down" />
              )}
              {fmt(Math.abs(change))}
            </span>
          )}
        </div>
        {details.length > 0 && (
          <p className="truncate text-sm capitalize text-gray-500 dark:text-gray-400">
            {details.join(" · ")}
          </p>
        )}
        {entry.notes && (
          <p className="truncate text-sm text-gray-500 dark:text-gray-400">
            {entry.notes}
          </p>
        )}
      </div>

      {/* always shown on touch screens; on hover/focus with a mouse */}
      <div className="flex shrink-0 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${noun} on ${label}`}
          className={cn(
            iconButton,
            "hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-zinc-800 dark:hover:text-gray-200",
          )}
        >
          <PencilIcon size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete ${noun} on ${label}`}
          className={cn(
            iconButton,
            "hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400",
          )}
        >
          <Trash2Icon size={16} aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}

// Entries newest first, each with its change from the one before. Shared
// by the weight and measurements pages.
export function EntryHistory({
  points,
  unit,
  noun,
  title = "History",
  isLoading,
  onEdit,
  onDelete,
  isDeleting,
  className,
}: {
  // oldest first
  points: Point[];
  // as shown after each value, e.g. "kg" or "in"
  unit: string;
  // what one entry is called, e.g. "weigh-in"
  noun: string;
  title?: string;
  isLoading: boolean;
  onEdit: (entry: BodyMeasurement) => void;
  onDelete: (id: string, options: { onSuccess: () => void }) => void;
  isDeleting: boolean;
  className?: string;
}) {
  const [pendingDelete, setPendingDelete] = useState<Point | null>(null);
  const newestFirst = [...points].reverse();

  return (
    <WidgetCard title={title} icon={HistoryIcon} className={className}>
      {isLoading ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : newestFirst.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Nothing logged yet.
        </p>
      ) : (
        <ul className="-mx-5 -mb-5 flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 divide-y divide-gray-100 dark:divide-zinc-800">
          {newestFirst.map((p) => (
            <EntryRow
              key={p.entry._id}
              point={p}
              unit={unit}
              noun={noun}
              onEdit={() => onEdit(p.entry)}
              onDelete={() => setPendingDelete(p)}
            />
          ))}
        </ul>
      )}

      <ConfirmModal
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        onConfirm={() =>
          pendingDelete &&
          onDelete(pendingDelete.entry._id, {
            onSuccess: () => setPendingDelete(null),
          })
        }
        title={`Delete this ${noun}?`}
        description={
          pendingDelete
            ? `${fmt(pendingDelete.value)} ${unit} on ${formatDate(pendingDelete.date)}. This can't be undone.`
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
