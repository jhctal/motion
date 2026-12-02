import type { BodyMeasurement } from "../api/body-measurements/use-body-measurements";
import { addDays, localDateKey } from "./sleep";

export type WeightUnit = "kg" | "lbs";

export const KG_PER_LB = 0.45359237;

export const TIMES_OF_DAY = ["morning", "afternoon", "evening"] as const;
export type TimeOfDay = (typeof TIMES_OF_DAY)[number];

// Quick picks for the free-text "conditions" field
export const CONDITIONS = ["Fasted", "After workout", "After eating"] as const;

export function convertWeight(value: number, from: string, to: WeightUnit) {
  if (from === to) return value;
  return to === "kg" ? value * KG_PER_LB : value / KG_PER_LB;
}

// One weigh-in in the display unit, with what we work out from the others
export type WeighIn = {
  entry: BodyMeasurement;
  key: string; // "YYYY-MM-DD"
  date: Date;
  value: number;
  // vs the weigh-in before it, by date (not the stored change, which goes
  // stale when entries are edited or back-filled)
  change: number | null;
  // mean of the weigh-ins in the 7 days up to and including this one
  trend: number;
};

// The day a weigh-in belongs to. The date is sent as a plain "YYYY-MM-DD"
// and stored as UTC midnight, so the UTC calendar day is the one picked.
export function weighInKey(entry: Pick<BodyMeasurement, "measuredDate">) {
  return entry.measuredDate.slice(0, 10);
}

const keyTime = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).getTime();
};

// Weigh-ins oldest first, converted to `unit`, with change and trend
export function toWeighIns(
  entries: BodyMeasurement[],
  unit: WeightUnit,
): WeighIn[] {
  const sorted = [...entries].sort(
    (a, b) =>
      a.measuredDate.localeCompare(b.measuredDate) ||
      (a.createdAt ?? "").localeCompare(b.createdAt ?? ""),
  );
  const out: WeighIn[] = [];
  for (const entry of sorted) {
    const key = weighInKey(entry);
    const value = convertWeight(entry.value, entry.unit, unit);
    const prev = out[out.length - 1];
    // the window for the trend: this day and the 6 before it
    const from = addDays(key, -6);
    const window = [
      ...out.filter((w) => w.key >= from).map((w) => w.value),
      value,
    ];
    out.push({
      entry,
      key,
      date: new Date(keyTime(key)),
      value,
      change: prev ? value - prev.value : null,
      trend: window.reduce((a, b) => a + b, 0) / window.length,
    });
  }
  return out;
}

// The most recent weigh-in on or before `key`
export function weighInOnOrBefore(weighIns: WeighIn[], key: string) {
  for (let i = weighIns.length - 1; i >= 0; i--) {
    if (weighIns[i].key <= key) return weighIns[i];
  }
  return null;
}

// Change in the trend line over the last `days`, from the trend on the
// latest weigh-in at least that long ago. Null without enough history.
export function trendChange(
  weighIns: WeighIn[],
  days: number,
  now = new Date(),
) {
  const latest = weighIns[weighIns.length - 1];
  const then = weighInOnOrBefore(weighIns, addDays(localDateKey(now), -days));
  if (!latest || !then || then === latest) return null;
  return latest.trend - then.trend;
}

// Weigh-ins whose day falls in the last `days` days, including today
export function lastDays(weighIns: WeighIn[], days: number, now = new Date()) {
  const from = addDays(localDateKey(now), -(days - 1));
  return weighIns.filter((w) => w.key >= from);
}
