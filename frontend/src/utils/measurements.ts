import type {
  BodyMeasurement,
  MeasurementType,
} from "../api/body-measurements/use-body-measurements";
import type { Preferences } from "../api/types/settings";
import { KG_PER_LB } from "./weight";

export type BodyPart = Exclude<MeasurementType, "weight">;
type Kind = "length" | "mass" | "percent";

// In the order they're shown: composition first, then head to toe
export const BODY_PARTS: { type: BodyPart; label: string; kind: Kind }[] = [
  { type: "body-fat", label: "Body fat", kind: "percent" },
  { type: "muscle-mass", label: "Muscle mass", kind: "mass" },
  { type: "neck", label: "Neck", kind: "length" },
  { type: "chest", label: "Chest", kind: "length" },
  { type: "bicep", label: "Bicep", kind: "length" },
  { type: "forearm", label: "Forearm", kind: "length" },
  { type: "waist", label: "Waist", kind: "length" },
  { type: "hips", label: "Hips", kind: "length" },
  { type: "thigh", label: "Thigh", kind: "length" },
  { type: "calf", label: "Calf", kind: "length" },
];

export const bodyPart = (type: BodyPart) =>
  BODY_PARTS.find((p) => p.type === type)!;

export type MeasurementUnit = "cm" | "inches" | "kg" | "lbs" | "percent";

// Units each kind can be logged in
export const UNITS_FOR: Record<Kind, MeasurementUnit[]> = {
  length: ["cm", "inches"],
  mass: ["kg", "lbs"],
  percent: ["percent"],
};

// Short form for display: "in", "%", else the unit itself
export const unitLabel = (unit: string) =>
  unit === "inches" ? "in" : unit === "percent" ? "%" : unit;

const CM_PER_INCH = 2.54;

// The unit to show a kind in, from the user's preferences
export function displayUnit(
  kind: Kind,
  prefs?: Pick<Preferences, "units" | "measurement_system">,
): MeasurementUnit {
  if (kind === "percent") return "percent";
  if (kind === "mass") return prefs?.units === "lbs" ? "lbs" : "kg";
  return prefs?.measurement_system === "imperial" ? "inches" : "cm";
}

export function convertMeasurement(
  value: number,
  from: string,
  to: MeasurementUnit,
) {
  if (from === to) return value;
  if (from === "inches" && to === "cm") return value * CM_PER_INCH;
  if (from === "cm" && to === "inches") return value / CM_PER_INCH;
  if (from === "lbs" && to === "kg") return value * KG_PER_LB;
  if (from === "kg" && to === "lbs") return value / KG_PER_LB;
  return value;
}

// The day an entry belongs to. The date is sent as a plain "YYYY-MM-DD" and
// stored as UTC midnight, so the UTC calendar day is the one picked.
export function measuredKey(entry: Pick<BodyMeasurement, "measuredDate">) {
  return entry.measuredDate.slice(0, 10);
}

export type Point = {
  entry: BodyMeasurement;
  key: string;
  date: Date;
  value: number;
  // vs the entry before it, by date
  change: number | null;
};

// One body part's entries, oldest first, in `unit`, each with its change
export function toSeries(
  entries: BodyMeasurement[],
  unit: MeasurementUnit,
): Point[] {
  const sorted = [...entries].sort(
    (a, b) =>
      a.measuredDate.localeCompare(b.measuredDate) ||
      (a.createdAt ?? "").localeCompare(b.createdAt ?? ""),
  );
  const out: Point[] = [];
  for (const entry of sorted) {
    const key = measuredKey(entry);
    const [y, m, d] = key.split("-").map(Number);
    const value = convertMeasurement(entry.value, entry.unit, unit);
    const prev = out[out.length - 1];
    out.push({
      entry,
      key,
      date: new Date(y, m - 1, d),
      value,
      change: prev ? value - prev.value : null,
    });
  }
  return out;
}

// Entries grouped by body part (weight left out; it has its own page)
export function groupByPart(entries: BodyMeasurement[]) {
  const groups = new Map<BodyPart, BodyMeasurement[]>();
  for (const e of entries) {
    if (e.measurementType === "weight") continue;
    const list = groups.get(e.measurementType) ?? [];
    list.push(e);
    groups.set(e.measurementType, list);
  }
  return groups;
}
