import type { NutritionLog } from "../api/nutrition/use-nutrition-logs";
import {
  dailyAverage,
  dayKey,
  groupByDay,
  loggedStreak,
  macroCalories,
  macroSplit,
} from "./nutrition";

const log = (
  date: string,
  calories: number,
  macros: Partial<Pick<NutritionLog, "protein" | "carbs" | "fat">> = {},
  createdAt = "",
): NutritionLog => ({
  _id: `${date}-${calories}-${createdAt}`,
  user: "u1",
  date: `${date}T00:00:00.000Z`,
  calories,
  protein: macros.protein ?? 0,
  carbs: macros.carbs ?? 0,
  fat: macros.fat ?? 0,
  createdAt,
  updatedAt: "",
});

describe("dayKey", () => {
  it("uses the stored UTC date, which is the day the user picked", () => {
    expect(dayKey({ date: "2026-06-09T00:00:00.000Z" })).toBe("2026-06-09");
  });
});

describe("macroCalories", () => {
  it("counts 4 kcal/g for protein and carbs, 9 for fat", () => {
    expect(macroCalories({ protein: 10, carbs: 10, fat: 10 })).toBe(170);
  });
});

describe("macroSplit", () => {
  it("splits by calories, not grams", () => {
    // 100 kcal each from protein, carbs and fat
    expect(macroSplit({ protein: 25, carbs: 25, fat: 100 / 9 })).toEqual({
      protein: 33,
      carbs: 33,
      fat: 33,
    });
  });

  it("is all zero with no macros", () => {
    expect(macroSplit({ protein: 0, carbs: 0, fat: 0 })).toEqual({
      protein: 0,
      carbs: 0,
      fat: 0,
    });
  });
});

describe("groupByDay", () => {
  it("groups entries by day with totals, in the order they were logged", () => {
    const days = groupByDay([
      log("2026-06-09", 300, { protein: 20 }, "2026-06-09T13:00:00Z"),
      log("2026-06-08", 700),
      log("2026-06-09", 500, { protein: 30 }, "2026-06-09T08:00:00Z"),
    ]);
    const day = days.get("2026-06-09")!;
    expect(day.entries.map((e) => e.calories)).toEqual([500, 300]);
    expect(day.totals).toEqual({ calories: 800, protein: 50, carbs: 0, fat: 0 });
    expect(days.get("2026-06-08")!.totals.calories).toBe(700);
  });
});

describe("dailyAverage", () => {
  it("averages only the days that have logs", () => {
    const days = groupByDay([
      log("2026-06-09", 2000, { protein: 150 }),
      log("2026-06-07", 1000, { protein: 50 }),
    ]);
    expect(dailyAverage(days, "2026-06-09", 7)).toEqual({
      calories: 1500,
      protein: 100,
      carbs: 0,
      fat: 0,
    });
  });

  it("is null when nothing is logged in the window", () => {
    const days = groupByDay([log("2026-05-01", 2000)]);
    expect(dailyAverage(days, "2026-06-09", 7)).toBeNull();
  });
});

describe("loggedStreak", () => {
  const now = new Date(2026, 5, 9, 12); // 9 June, local time

  it("counts back from today", () => {
    const days = groupByDay([
      log("2026-06-09", 1),
      log("2026-06-08", 1),
      log("2026-06-06", 1),
    ]);
    expect(loggedStreak(days, now)).toBe(2);
  });

  it("doesn't break just because today isn't logged yet", () => {
    const days = groupByDay([log("2026-06-08", 1), log("2026-06-07", 1)]);
    expect(loggedStreak(days, now)).toBe(2);
  });

  it("is zero after a missed day", () => {
    const days = groupByDay([log("2026-06-07", 1)]);
    expect(loggedStreak(days, now)).toBe(0);
  });
});
