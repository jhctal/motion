import { useId } from "react";
import { Link } from "@tanstack/react-router";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ArrowRightIcon,
  XIcon,
} from "lucide-react";
import type { WorkoutSession } from "../../api/workout-types";
import { useWorkoutSession } from "../../api/workouts/use-workout-sessions";
import Modal from "../modal";
import {
  CompletedExerciseList,
  CompletedSummary,
} from "../completed-session";
import { Skeleton } from "./widget-card";
import {
  formatCompact,
  formatDate,
  formatDuration,
  formatTime,
} from "../../utils/format-date";

// A day's workouts from the frequency calendar. Starts as a list; picking
// one shows it in full, with a link through to its own page.
export function DayWorkoutsModal({
  date,
  sessions,
  selectedId,
  onSelect,
  onClose,
}: {
  date: Date | null;
  sessions: WorkoutSession[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const open = date !== null && sessions.length > 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      className="max-w-xl max-h-[85dvh]"
    >
      {selectedId ? (
        <WorkoutDetail
          id={selectedId}
          titleId={titleId}
          onBack={() => onSelect(null)}
          onClose={onClose}
        />
      ) : (
        <>
          <Header onClose={onClose}>
            <h2
              id={titleId}
              className="text-lg font-semibold text-gray-900 dark:text-white"
            >
              {date &&
                formatDate(date, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {sessions.length} {sessions.length === 1 ? "workout" : "workouts"}
            </p>
          </Header>
          <ul className="-mx-1 px-1 flex flex-col gap-2 overflow-y-auto overscroll-contain">
            {sessions.map((session) => (
              <li key={session._id}>
                <SessionRow
                  session={session}
                  onClick={() => onSelect(session._id)}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </Modal>
  );
}

function Header({
  children,
  onClose,
}: {
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">{children}</div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="size-8 shrink-0 grid place-items-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-zinc-800 dark:hover:text-white"
      >
        <XIcon size={18} />
      </button>
    </div>
  );
}

function SessionRow({
  session,
  onClick,
}: {
  session: WorkoutSession;
  onClick: () => void;
}) {
  const detail = [
    session.startedAt && formatTime(session.startedAt),
    session.duration > 0 && formatDuration(session.duration),
    session.totalWeight > 0 && `${formatCompact(session.totalWeight)} kg`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <button
      type="button"
      onClick={onClick}
      className="group w-full flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 text-left shadow-sm transition-all hover:border-orange-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-orange-500/50"
    >
      <span className="flex-1 min-w-0 flex flex-col gap-0.5">
        <span className="truncate font-semibold capitalize text-gray-900 transition-colors group-hover:text-orange-600 dark:text-white dark:group-hover:text-orange-400">
          {session.name}
        </span>
        {detail && (
          <span className="text-xs tabular-nums text-gray-500 dark:text-gray-400">
            {detail}
          </span>
        )}
      </span>
      <ChevronRightIcon
        size={18}
        aria-hidden="true"
        className="shrink-0 text-gray-300 transition-transform group-hover:translate-x-0.5 group-hover:text-orange-500 dark:text-zinc-600"
      />
    </button>
  );
}

// The widget's list skips exercise details, so fetch the full session here
function WorkoutDetail({
  id,
  titleId,
  onBack,
  onClose,
}: {
  id: string;
  titleId: string;
  onBack: () => void;
  onClose: () => void;
}) {
  const { data: session, isLoading, error } = useWorkoutSession(id);

  return (
    <>
      <Header onClose={onClose}>
        <button
          type="button"
          onClick={onBack}
          className="-ml-1 mb-1 inline-flex items-center gap-0.5 rounded text-xs font-medium text-gray-500 transition-colors hover:text-orange-600 dark:text-gray-400 dark:hover:text-orange-400"
        >
          <ChevronLeftIcon size={14} aria-hidden="true" />
          All workouts
        </button>
        <h2
          id={titleId}
          className="truncate text-lg font-semibold capitalize text-gray-900 dark:text-white"
        >
          {session?.name ?? "Workout"}
        </h2>
        {session?.startedAt && (
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {formatDate(session.startedAt, {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}{" "}
            · {formatTime(session.startedAt)}
          </p>
        )}
      </Header>

      <div className="-mx-1 px-1 overflow-y-auto overscroll-contain">
        {isLoading ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : error || !session ? (
          <p className="text-sm text-red-500">Couldn't load this workout.</p>
        ) : (
          <>
            <CompletedSummary session={session} />
            <CompletedExerciseList session={session} />
          </>
        )}
      </div>

      <Link
        to="/my-logs/$id"
        params={{ id }}
        className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-orange-500 px-4 font-medium text-white transition-colors hover:bg-orange-600"
      >
        Go to workout
        <ArrowRightIcon size={16} aria-hidden="true" />
      </Link>
    </>
  );
}
