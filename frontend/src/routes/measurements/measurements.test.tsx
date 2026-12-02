import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import * as hooks from "../../api/body-measurements/use-body-measurements";
import useUserProfile from "../../api/user/use-user-profile";
import { addDays, localDateKey } from "../../utils/sleep";
import { RouteComponent } from "./index";

vi.mock("../../api/body-measurements/use-body-measurements");
vi.mock("../../api/user/use-user-profile");
// the route's own options aren't under test
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => options,
  redirect: vi.fn(),
}));

const today = localDateKey(new Date());

const entry = (
  id: string,
  type: hooks.MeasurementType,
  daysAgo: number,
  value: number,
  unit: string,
): hooks.BodyMeasurement => ({
  _id: id,
  user: "u1",
  measurementType: type,
  value,
  unit,
  measuredDate: `${addDays(today, -daysAgo)}T00:00:00.000Z`,
  createdAt: "",
  updatedAt: "",
});

const mockEntries = [
  entry("w1", "waist", 30, 84, "cm"),
  entry("w2", "waist", 10, 82, "cm"),
  entry("c1", "chest", 2, 100, "cm"),
  // weight has its own page and is left out here
  entry("x1", "weight", 0, 80, "kg"),
];

const mockCreate = vi.fn().mockResolvedValue({});
const mockUpdate = vi.fn();
const mockDelete = vi.fn();

const mockEntriesHook = (data: hooks.BodyMeasurement[], isLoading = false) =>
  vi.mocked(hooks.useBodyMeasurements).mockReturnValue({
    data,
    isLoading,
  } as unknown as ReturnType<typeof hooks.useBodyMeasurements>);

const mockSystem = (measurement_system: "metric" | "imperial") =>
  vi.mocked(useUserProfile).mockReturnValue({
    data: { preferences: { measurement_system, units: "kg" } },
  } as unknown as ReturnType<typeof useUserProfile>);

beforeEach(() => {
  mockEntriesHook(mockEntries);
  mockSystem("metric");
  vi.mocked(hooks.useCreateBodyMeasurement).mockReturnValue({
    mutateAsync: mockCreate,
  } as never);
  vi.mocked(hooks.useUpdateBodyMeasurement).mockReturnValue({
    mutate: mockUpdate,
    reset: vi.fn(),
    isPending: false,
    error: null,
  } as never);
  vi.mocked(hooks.useDeleteBodyMeasurement).mockReturnValue({
    mutate: mockDelete,
    isPending: false,
  } as never);
});

afterEach(() => vi.clearAllMocks());

const card = (name: RegExp) =>
  within(screen.getByRole("group", { name: "Body parts" })).getByRole(
    "button",
    { name },
  );

describe("MeasurementsPage", () => {
  it("shows a card for every body part, starting on the latest measured", () => {
    render(<RouteComponent />);
    const cards = within(
      screen.getByRole("group", { name: "Body parts" }),
    ).getAllByRole("button");
    expect(cards).toHaveLength(10);
    expect(card(/^chest/i)).toHaveAttribute("aria-pressed", "true");
    expect(card(/^hips/i)).toHaveTextContent(/not logged yet/i);
  });

  it("shows the selected part's history, with changes worked out", async () => {
    const user = userEvent.setup();
    render(<RouteComponent />);
    await user.click(card(/^waist/i));

    const history = screen.getByRole("region", { name: "Waist history" });
    expect(
      within(history).getAllByRole("button", { name: /^edit waist/i }),
    ).toHaveLength(2);
    // 84 → 82
    expect(within(history).getByText("2")).toBeInTheDocument();
  });

  it("converts to inches for imperial users", () => {
    mockSystem("imperial");
    render(<RouteComponent />);
    // 100 cm chest
    expect(card(/^chest/i)).toHaveTextContent("39.4");
    expect(card(/^chest/i)).toHaveTextContent("in");
  });

  it("logs only the parts that were filled in", async () => {
    const user = userEvent.setup();
    render(<RouteComponent />);
    await user.click(
      screen.getByRole("button", { name: /log measurements/i }),
    );

    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText("Waist (cm)"), "81.5");
    await user.type(within(dialog).getByLabelText("Bicep (cm)"), "38");
    await user.click(
      within(dialog).getByRole("button", { name: "Save 2 measurements" }),
    );

    expect(mockCreate).toHaveBeenCalledTimes(2);
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        measurementType: "waist",
        value: 81.5,
        unit: "cm",
        measuredDate: today,
      }),
    );
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ measurementType: "bicep", value: 38 }),
    );
  });

  it("edits an entry", async () => {
    const user = userEvent.setup();
    render(<RouteComponent />);
    const history = screen.getByRole("region", { name: "Chest history" });
    await user.click(
      within(history).getByRole("button", { name: /^edit chest/i }),
    );

    const dialog = screen.getByRole("dialog");
    const value = within(dialog).getByLabelText("Chest");
    await user.clear(value);
    await user.type(value, "101");
    await user.click(
      within(dialog).getByRole("button", { name: "Save changes" }),
    );

    expect(mockUpdate).toHaveBeenCalledWith(
      { id: "c1", data: expect.objectContaining({ value: 101, unit: "cm" }) },
      expect.any(Object),
    );
  });

  it("asks before deleting", async () => {
    const user = userEvent.setup();
    render(<RouteComponent />);
    const history = screen.getByRole("region", { name: "Chest history" });
    await user.click(
      within(history).getByRole("button", { name: /^delete chest/i }),
    );
    expect(mockDelete).not.toHaveBeenCalled();

    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Delete",
      }),
    );
    expect(mockDelete).toHaveBeenCalledWith("c1", expect.any(Object));
  });

  it("shows an empty state when only weight is logged", () => {
    mockEntriesHook([entry("x1", "weight", 0, 80, "kg")]);
    render(<RouteComponent />);
    expect(screen.getByText(/no measurements yet/i)).toBeInTheDocument();
  });
});
