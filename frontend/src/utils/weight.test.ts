import type { BodyMeasurement } from "../api/body-measurements/use-body-measurements";
import {
  convertWeight,
  lastDays,
  toWeighIns,
  trendChange,
  weighInKey,
} from "./weight";

const entry = (
  date: string,
  value: number,
  unit = "kg",
  extra: Partial<BodyMeasurement> = {},
): BodyMeasurement => ({
  _id: `${date}-${value}`,
  user: "u1",
  measurementType: "weight",
  value,
  unit,
  measuredDate: `${date}T00:00:00.000Z`,
  createdAt: "",
  updatedAt: "",
  ...extra,
});

describe("convertWeight", () => {
  it("converts between kg and lbs", () => {
    expect(convertWeight(100, "lbs", "kg")).toBeCloseTo(45.36, 2);
    expect(convertWeight(45.359237, "kg", "lbs")).toBeCloseTo(100, 6);
    expect(convertWeight(80, "kg", "kg")).toBe(80);
  });
});

describe("weighInKey", () => {
  it("uses the stored UTC date, which is the day the user picked", () => {
    expect(weighInKey({ measuredDate: "2026-06-09T00:00:00.000Z" })).toBe(
      "2026-06-09",
    );
  });
});

describe("toWeighIns", () => {
  it("sorts oldest first and works out each change from the one before", () => {
    const w = toWeighIns(
      [
        entry("2026-06-09", 80),
        entry("2026-06-01", 82),
        // back-filled with a stale stored change, which is ignored
        entry("2026-06-05", 81, "kg", { change: 99 }),
      ],
      "kg",
    );
    expect(w.map((x) => x.key)).toEqual([
      "2026-06-01",
      "2026-06-05",
      "2026-06-09",
    ]);
    expect(w.map((x) => x.change)).toEqual([null, -1, -1]);
  });

  it("converts mixed units into the display unit", () => {
    const w = toWeighIns(
      [entry("2026-06-01", 176.37, "lbs"), entry("2026-06-02", 80, "kg")],
      "kg",
    );
    expect(w[0].value).toBeCloseTo(80, 1);
    expect(w[1].change).toBeCloseTo(0, 1);
  });

  it("averages the last 7 days for the trend", () => {
    const w = toWeighIns(
      [
        entry("2026-06-01", 90), // more than 6 days before the last
        entry("2026-06-03", 80),
        entry("2026-06-09", 82),
      ],
      "kg",
    );
    expect(w[0].trend).toBe(90);
    expect(w[1].trend).toBe(85);
    expect(w[2].trend).toBe(81);
  });
});

describe("trendChange", () => {
  const now = new Date(2026, 5, 30, 12); // 30 June, local time

  it("compares the latest trend with the trend that many days ago", () => {
    const w = toWeighIns(
      [entry("2026-06-01", 84), entry("2026-06-30", 80)],
      "kg",
    );
    expect(trendChange(w, 7, now)).toBe(-4);
  });

  it("is null without a weigh-in old enough to compare", () => {
    const w = toWeighIns(
      [entry("2026-06-28", 84), entry("2026-06-30", 80)],
      "kg",
    );
    expect(trendChange(w, 7, now)).toBeNull();
  });
});

describe("lastDays", () => {
  it("keeps weigh-ins from the last n days, including today", () => {
    const now = new Date(2026, 5, 30, 12);
    const w = toWeighIns(
      [
        entry("2026-05-31", 1),
        entry("2026-06-01", 1),
        entry("2026-06-30", 1),
      ],
      "kg",
    );
    expect(lastDays(w, 30, now).map((x) => x.key)).toEqual([
      "2026-06-01",
      "2026-06-30",
    ]);
  });
});
