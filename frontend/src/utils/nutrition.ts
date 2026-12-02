import type { NutritionLog } from "../api/nutrition/use-nutrition-logs";
import { addDays, localDateKey } from "./sleep";

export const MEALS = ["Breakfast", "Lunch", "Dinner", "Snack"] as const;

export const FOOD_CATEGORIES = [
  "meat",
  "fish",
  "dairy",
  "eggs",
  "grains",
  "vegetables",
  "fruit",
  "nuts",
  "legumes",
  "snacks",
  "drinks",
  "other",
] as const;
export type FoodCategory = (typeof FOOD_CATEGORIES)[number];

export const MACROS = ["protein", "carbs", "fat"] as const;
export type Macro = (typeof MACROS)[number];

// Energy per gram, for turning macros into calories
export const KCAL_PER_GRAM: Record<Macro, number> = {
  protein: 4,
  carbs: 4,
  fat: 9,
};

export type Totals = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type Day = {
  key: string;
  // in the order they were logged
  entries: NutritionLog[];
  totals: Totals;
};

const ZERO: Totals = { calories: 0, protein: 0, carbs: 0, fat: 0 };

// The day a log belongs to. The date is sent as a plain "YYYY-MM-DD" and
// stored as UTC midnight, so the UTC calendar day is the one the user picked.
export function dayKey(log: Pick<NutritionLog, "date">) {
  return log.date.slice(0, 10);
}

export function sumTotals(logs: Totals[]): Totals {
  return logs.reduce(
    (acc, log) => ({
      calories: acc.calories + (log.calories || 0),
      protein: acc.protein + (log.protein || 0),
      carbs: acc.carbs + (log.carbs || 0),
      fat: acc.fat + (log.fat || 0),
    }),
    ZERO,
  );
}

// Calories the macros account for, e.g. to fill in or sanity-check a total
export function macroCalories(m: Pick<Totals, Macro>) {
  return MACROS.reduce((sum, k) => sum + (m[k] || 0) * KCAL_PER_GRAM[k], 0);
}

// Share of macro calories from each macro, as whole percentages
export function macroSplit(m: Pick<Totals, Macro>): Record<Macro, number> {
  const total = macroCalories(m);
  if (!total) return { protein: 0, carbs: 0, fat: 0 };
  const pct = (k: Macro) =>
    Math.round(((m[k] || 0) * KCAL_PER_GRAM[k] * 100) / total);
  return { protein: pct("protein"), carbs: pct("carbs"), fat: pct("fat") };
}

export function groupByDay(logs: NutritionLog[]) {
  const days = new Map<string, Day>();
  const oldestFirst = [...logs].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.createdAt ?? "").localeCompare(b.createdAt ?? ""),
  );
  for (const log of oldestFirst) {
    const key = dayKey(log);
    const day = days.get(key) ?? { key, entries: [], totals: ZERO };
    day.entries.push(log);
    days.set(key, day);
  }
  for (const day of days.values()) day.totals = sumTotals(day.entries);
  return days;
}

// Daily average over the `count` days ending at `endKey`, counting only days
// with something logged (an unlogged day isn't a zero-calorie day)
export function dailyAverage(
  days: Map<string, Day>,
  endKey: string,
  count: number,
): Totals | null {
  const logged = Array.from({ length: count }, (_, i) =>
    days.get(addDays(endKey, -i)),
  ).filter((d): d is Day => !!d);
  if (logged.length === 0) return null;
  const sum = sumTotals(logged.map((d) => d.totals));
  return {
    calories: Math.round(sum.calories / logged.length),
    protein: Math.round(sum.protein / logged.length),
    carbs: Math.round(sum.carbs / logged.length),
    fat: Math.round(sum.fat / logged.length),
  };
}

// Days in a row with something logged, up to today. Today not being logged
// yet doesn't break the streak, since the day isn't over.
export function loggedStreak(days: Map<string, Day>, now = new Date()) {
  const today = localDateKey(now);
  let key = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(key)) {
    streak++;
    key = addDays(key, -1);
  }
  return streak;
}
