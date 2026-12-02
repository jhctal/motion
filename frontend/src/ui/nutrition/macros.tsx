import type { ReactNode } from "react";
import cn from "../../utils/cn";
import { formatNumber } from "../../utils/format-date";
import {
  KCAL_PER_GRAM,
  MACROS,
  macroSplit,
  type Macro,
  type Totals,
} from "../../utils/nutrition";

// these only need the grams of each macro
type Macros = Pick<Totals, Macro>;
import { MACRO_STYLES } from "./styles";

const R = 40;
const CIRCUMFERENCE = 2 * Math.PI * R;
// a sliver of track between segments
const GAP = 1.5;

// Ring split by where the calories came from, with anything in the middle
export function MacroDonut({
  totals,
  className,
  children,
}: {
  totals: Macros;
  className?: string;
  children?: ReactNode;
}) {
  const kcal = MACROS.map((m) => (totals[m] || 0) * KCAL_PER_GRAM[m]);
  const sum = kcal.reduce((a, b) => a + b, 0);
  const segments = MACROS.map((m, i) => {
    const length = sum ? (kcal[i] / sum) * CIRCUMFERENCE : 0;
    const offset = sum
      ? (kcal.slice(0, i).reduce((a, b) => a + b, 0) / sum) * CIRCUMFERENCE
      : 0;
    return { m, length, offset };
  }).filter((s) => s.length > 0);
  const gap = segments.length > 1 ? GAP : 0;

  return (
    <div className={cn("relative aspect-square", className)}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
        <circle
          cx="50"
          cy="50"
          r={R}
          fill="none"
          strokeWidth="11"
          className="stroke-gray-100 dark:stroke-zinc-800"
        />
        {segments.map(({ m, length, offset }) => (
          <circle
            key={m}
            cx="50"
            cy="50"
            r={R}
            fill="none"
            strokeWidth="11"
            strokeLinecap="butt"
            strokeDasharray={`${Math.max(length - gap, 0)} ${CIRCUMFERENCE}`}
            strokeDashoffset={-offset}
            className={cn(
              MACRO_STYLES[m].stroke,
              "transition-[stroke-dasharray,stroke-dashoffset] duration-500 ease-out motion-reduce:transition-none",
            )}
          />
        ))}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        {children}
      </div>
    </div>
  );
}

// A row per macro: grams, share of calories, and a bar of that share
export function MacroBreakdown({
  totals,
  className,
}: {
  totals: Macros;
  className?: string;
}) {
  const split = macroSplit(totals);
  return (
    <dl className={cn("flex flex-col gap-3", className)}>
      {MACROS.map((m) => (
        <div key={m} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <dt className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
              <span className={cn("size-2.5 rounded-full", MACRO_STYLES[m].bar)} />
              {MACRO_STYLES[m].label}
            </dt>
            <dd className="tabular-nums">
              <span className="font-semibold text-gray-900 dark:text-white">
                {formatNumber(totals[m] || 0, { maximumFractionDigits: 0 })}g
              </span>
              <span className="ml-1.5 text-xs text-gray-500 dark:text-gray-400">
                {split[m]}%
              </span>
            </dd>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-zinc-800">
            <div
              className={cn(
                "h-full rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none",
                MACRO_STYLES[m].bar,
              )}
              style={{ width: `${split[m]}%` }}
            />
          </div>
        </div>
      ))}
    </dl>
  );
}

// One thin bar split by macro share, for compact rows
export function MacroStrip({
  totals,
  className,
}: {
  totals: Macros;
  className?: string;
}) {
  const split = macroSplit(totals);
  const hasMacros = MACROS.some((m) => split[m] > 0);
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex h-1.5 gap-px overflow-hidden rounded-full bg-gray-100 dark:bg-zinc-800",
        className,
      )}
    >
      {hasMacros &&
        MACROS.map((m) =>
          split[m] > 0 ? (
            <div
              key={m}
              className={MACRO_STYLES[m].bar}
              style={{ width: `${split[m]}%` }}
            />
          ) : null,
        )}
    </div>
  );
}

// "P 30g · C 50g · F 20g" with each letter in its macro colour
export function MacroChips({
  totals,
  className,
}: {
  totals: Macros;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs tabular-nums text-gray-500 dark:text-gray-400",
        className,
      )}
    >
      {MACROS.map((m) => (
        <span key={m}>
          <span className="sr-only">{MACRO_STYLES[m].label} </span>
          <span
            aria-hidden="true"
            className={cn("font-semibold", MACRO_STYLES[m].text)}
          >
            {MACRO_STYLES[m].short}{" "}
          </span>
          {formatNumber(totals[m] || 0, { maximumFractionDigits: 0 })}g
        </span>
      ))}
    </span>
  );
}
