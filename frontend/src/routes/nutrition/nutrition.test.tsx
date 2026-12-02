import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import * as hooks from "../../api/nutrition/use-nutrition-logs";
import useUserProfile from "../../api/user/use-user-profile";
import { addDays, localDateKey } from "../../utils/sleep";
import { RouteComponent } from "./index";

vi.mock("../../api/nutrition/use-nutrition-logs");
vi.mock("../../api/user/use-user-profile");

const today = localDateKey(new Date());
const yesterday = addDays(today, -1);

const mockLogs: hooks.NutritionLog[] = [
  {
    _id: "1",
    user: "u1",
    date: `${today}T00:00:00.000Z`,
    calories: 500,
    protein: 30,
    carbs: 50,
    fat: 20,
    createdAt: `${today}T08:00:00.000Z`,
    updatedAt: "",
  },
  {
    _id: "2",
    user: "u1",
    date: `${today}T00:00:00.000Z`,
    calories: 300,
    protein: 20,
    carbs: 30,
    fat: 10,
    label: "Lunch",
    category: "meat",
    createdAt: `${today}T13:00:00.000Z`,
    updatedAt: "",
  },
  {
    _id: "3",
    user: "u1",
    date: `${yesterday}T00:00:00.000Z`,
    calories: 700,
    protein: 50,
    carbs: 60,
    fat: 25,
    createdAt: "",
    updatedAt: "",
  },
];

const mockCreate = vi.fn();
const mockUpdate = vi.fn();
const mockDelete = vi.fn();

const mockLogsHook = (data: hooks.NutritionLog[] | undefined, isLoading = false) =>
  vi.mocked(hooks.useNutritionLogs).mockReturnValue({
    data,
    isLoading,
  } as unknown as ReturnType<typeof hooks.useNutritionLogs>);

const mutation = (mutate: typeof mockCreate) =>
  ({ mutate, reset: vi.fn(), isPending: false, error: null }) as never;

beforeEach(() => {
  mockLogsHook(mockLogs);
  vi.mocked(hooks.useCreateNutritionLog).mockReturnValue(mutation(mockCreate));
  vi.mocked(hooks.useUpdateNutritionLog).mockReturnValue(mutation(mockUpdate));
  vi.mocked(hooks.useDeleteNutritionLog).mockReturnValue(mutation(mockDelete));
  vi.mocked(useUserProfile).mockReturnValue({
    data: { weight: 80, preferences: { units: "kg" } },
  } as unknown as ReturnType<typeof useUserProfile>);
});

afterEach(() => vi.clearAllMocks());

const foodLog = () => screen.getByRole("region", { name: "Food log" });

describe("NutritionPage", () => {
  it("lists every entry with edit and delete", () => {
    render(<RouteComponent />);
    expect(
      within(foodLog()).getAllByRole("button", { name: /^delete /i }),
    ).toHaveLength(3);
    expect(
      within(foodLog()).getAllByRole("button", { name: /^edit /i }),
    ).toHaveLength(3);
  });

  it("groups same-day entries under one day with its total", () => {
    render(<RouteComponent />);
    // today: 500 + 300
    expect(within(foodLog()).getByText("800")).toBeInTheDocument();
    // "today", capitalised by CSS
    expect(within(foodLog()).getByText(/^today$/i)).toBeInTheDocument();
  });

  it("shows an entry's label and category", () => {
    render(<RouteComponent />);
    expect(within(foodLog()).getByText("Lunch")).toBeInTheDocument();
    expect(within(foodLog()).getByText("meat")).toBeInTheDocument();
  });

  it("shows protein per kg of body weight", () => {
    render(<RouteComponent />);
    // (50 today + 50 yesterday) / 2 days = 50g a day, over 80kg
    expect(screen.getByText(/0\.6\s*g\/kg/)).toBeInTheDocument();
  });

  it("logs food from the modal", async () => {
    const user = userEvent.setup();
    render(<RouteComponent />);
    await user.click(screen.getByRole("button", { name: /log food/i }));

    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Dinner" }));
    await user.click(within(dialog).getByRole("radio", { name: /fish/i }));
    await user.type(within(dialog).getByLabelText("Calories"), "900");
    await user.type(within(dialog).getByLabelText("Protein (g)"), "45");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        label: "Dinner",
        category: "fish",
        calories: 900,
        protein: 45,
        date: today,
      }),
      expect.any(Object),
    );
  });

  it("uses the macros as the total when calories are left empty", async () => {
    const user = userEvent.setup();
    render(<RouteComponent />);
    await user.click(screen.getByRole("button", { name: /log food/i }));

    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText("Protein (g)"), "10");
    await user.type(within(dialog).getByLabelText("Fat (g)"), "10");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    // 10g protein × 4 + 10g fat × 9
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ calories: 130 }),
      expect.any(Object),
    );
  });

  it("edits an entry", async () => {
    const user = userEvent.setup();
    render(<RouteComponent />);
    await user.click(
      within(foodLog()).getByRole("button", { name: "Edit Lunch" }),
    );

    const dialog = screen.getByRole("dialog");
    const calories = within(dialog).getByLabelText("Calories");
    expect(calories).toHaveValue(300);
    await user.clear(calories);
    await user.type(calories, "350");
    await user.click(
      within(dialog).getByRole("button", { name: "Save changes" }),
    );

    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ id: "2", calories: 350, label: "Lunch" }),
      expect.any(Object),
    );
  });

  it("asks before deleting, then deletes the right entry", async () => {
    const user = userEvent.setup();
    render(<RouteComponent />);
    await user.click(
      within(foodLog()).getByRole("button", { name: "Delete Lunch" }),
    );
    expect(mockDelete).not.toHaveBeenCalled();

    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(mockDelete).toHaveBeenCalledWith("2", expect.any(Object));
  });

  it("shows an empty state with nothing logged", () => {
    mockLogsHook([]);
    render(<RouteComponent />);
    expect(screen.getByText(/no food logged yet/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /log food/i })).toBeInTheDocument();
  });

  it("shows loading placeholders", () => {
    mockLogsHook(undefined, true);
    render(<RouteComponent />);
    expect(screen.getAllByLabelText("Loading").length).toBeGreaterThan(0);
  });
});
