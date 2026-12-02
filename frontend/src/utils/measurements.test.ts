import type { BodyMeasurement } from "../api/body-measurements/use-body-measurements";
import {
  convertMeasurement,
  displayUnit,
  groupByPart,
  toSeries,
  unitLabel,
} from "./measurements";

const entry = (
  type: BodyMeasurement["measurementType"],
  date: string,
  value: number,
  unit: string,
): BodyMeasurement => ({
  _id: `${type}-${date}`,
  user: "u1",
  measurementType: type,
  value,
  unit,
  measuredDate: `${date}T00:00:00.000Z`,
  createdAt: "",
  updatedAt: "",
});

describe("displayUnit", () => {
  it("follows the user's preferences", () => {
    expect(displayUnit("length", { measurement_system: "imperial", units: "kg" })).toBe("inches");
    expect(displayUnit("length", { measurement_system: "metric", units: "kg" })).toBe("cm");
    expect(displayUnit("mass", { measurement_system: "metric", units: "lbs" })).toBe("lbs");
    expect(displayUnit("percent")).toBe("percent");
  });

  it("defaults to metric", () => {
    expect(displayUnit("length")).toBe("cm");
    expect(displayUnit("mass")).toBe("kg");
  });
});

describe("convertMeasurement", () => {
  it("converts lengths and masses", () => {
    expect(convertMeasurement(10, "inches", "cm")).toBeCloseTo(25.4);
    expect(convertMeasurement(25.4, "cm", "inches")).toBeCloseTo(10);
    expect(convertMeasurement(10, "lbs", "kg")).toBeCloseTo(4.536, 3);
    expect(convertMeasurement(15, "percent", "percent")).toBe(15);
  });
});

describe("unitLabel", () => {
  it("shortens inches and percent", () => {
    expect(unitLabel("inches")).toBe("in");
    expect(unitLabel("percent")).toBe("%");
    expect(unitLabel("cm")).toBe("cm");
  });
});

describe("toSeries", () => {
  it("sorts by date, converts, and works out each change", () => {
    const s = toSeries(
      [
        entry("waist", "2026-06-10", 80, "cm"),
        entry("waist", "2026-06-01", 32, "inches"),
      ],
      "cm",
    );
    expect(s.map((p) => p.key)).toEqual(["2026-06-01", "2026-06-10"]);
    expect(s[0].value).toBeCloseTo(81.28);
    expect(s[1].change).toBeCloseTo(-1.28);
  });
});

describe("groupByPart", () => {
  it("groups by body part and leaves weight out", () => {
    const groups = groupByPart([
      entry("waist", "2026-06-01", 80, "cm"),
      entry("weight", "2026-06-01", 80, "kg"),
      entry("waist", "2026-06-02", 79, "cm"),
      entry("chest", "2026-06-01", 100, "cm"),
    ]);
    expect([...groups.keys()]).toEqual(["waist", "chest"]);
    expect(groups.get("waist")).toHaveLength(2);
  });
});
