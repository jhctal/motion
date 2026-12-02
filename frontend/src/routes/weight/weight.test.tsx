import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import * as hooks from "../../api/body-measurements/use-body-measurements";
import useUserProfile from "../../api/user/use-user-profile";
import { addDays, localDateKey } from "../../utils/sleep";
import { RouteComponent } from "./index";

vi.mock("../../api/body-measurements/use-body-measurements");
vi.mock("../../api/user/use-user-profile");

const today = localDateKey(new Date());

const entry = (
  id: string,
  daysAgo: number,
  value: number,
  extra: Partial<hooks.BodyMeasurement> = {},
): hooks.BodyMeasurement => ({
  _id: id,
  user: "u1",
  measurementType: "weight",
  value,
  unit: "lbs",
  measuredDate: `${addDays(today, -daysAgo)}T00:00:00.000Z`,
  createdAt: "",
  updatedAt: "",
  ...extra,
});

// newest first, as the API sends them
const mockEntries = [
  entry("1", 0, 180),
  // stored change is stale (as after an edit); the page works it out itself
  entry("2", 1, 179.5, { change: 42, timeOfDay: "morning", conditions: "Fasted" }),
  entry("3", 2, 181),
];

const mockCreate = vi.fn();
const mockUpdate = vi.fn();
const mockDelete = vi.fn();

const mockEntriesHook = (
  data: hooks.BodyMeasurement[] | undefined,
  isLoading = false,
) =>
  vi.mocked(hooks.useBodyMeasurements).mockReturnValue({
    data,
    isLoading,
  } as unknown as ReturnType<typeof hooks.useBodyMeasurements>);

const mockUnits = (units: "kg" | "lbs") =>
  vi.mocked(useUserProfile).mockReturnValue({
    data: { preferences: { units } },
  } as unknown as ReturnType<typeof useUserProfile>);

const mutation = (mutate: typeof mockCreate) =>
  ({ mutate, reset: vi.fn(), isPending: false, error: null }) as never;

beforeEach(() => {
  mockEntriesHook(mockEntries);
  mockUnits("lbs");
  vi.mocked(hooks.useCreateBodyMeasurement).mockReturnValue(
    mutation(mockCreate),
  );
  vi.mocked(hooks.useUpdateBodyMeasurement).mockReturnValue(
    mutation(mockUpdate),
  );
  vi.mocked(hooks.useDeleteBodyMeasurement).mockReturnValue(
    mutation(mockDelete),
  );
});

afterEach(() => vi.clearAllMocks());

const history = () => screen.getByRole("region", { name: "History" });

describe("WeightPage", () => {
  it("lists every weigh-in with edit and delete", () => {
    render(<RouteComponent />);
    expect(
      within(history()).getAllByRole("button", { name: /^edit weigh-in/i }),
    ).toHaveLength(3);
    expect(
      within(history()).getAllByRole("button", { name: /^delete weigh-in/i }),
    ).toHaveLength(3);
  });

  it("works out each change from the weigh-in before it", () => {
    render(<RouteComponent />);
    const list = within(history());
    // 181 → 179.5 → 180
    expect(list.getByText("1.5")).toBeInTheDocument();
    expect(list.getByText("0.5")).toBeInTheDocument();
    expect(list.queryByText("42")).not.toBeInTheDocument();
  });

  it("shows time of day and conditions on a weigh-in", () => {
    render(<RouteComponent />);
    expect(within(history()).getByText("morning · Fasted")).toBeInTheDocument();
  });

  it("converts everything to the preferred unit", () => {
    mockUnits("kg");
    render(<RouteComponent />);
    // 180 lbs
    expect(within(history()).getByText("81.6")).toBeInTheDocument();
    expect(within(history()).getAllByText("kg").length).toBeGreaterThan(0);
  });

  it("logs a weigh-in, starting from the last weight", async () => {
    const user = userEvent.setup();
    render(<RouteComponent />);
    await user.click(screen.getByRole("button", { name: /log weight/i }));

    const dialog = screen.getByRole("dialog");
    const weight = within(dialog).getByLabelText("Weight");
    expect(weight).toHaveValue(180);

    await user.clear(weight);
    await user.type(weight, "178.4");
    expect(within(dialog).getByText("−1.6 lbs since last time")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Fasted" }));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        measurementType: "weight",
        value: 178.4,
        unit: "lbs",
        measuredDate: today,
        conditions: "Fasted",
      }),
      expect.any(Object),
    );
  });

  it("edits a weigh-in", async () => {
    const user = userEvent.setup();
    render(<RouteComponent />);
    const edits = within(history()).getAllByRole("button", {
      name: /^edit weigh-in/i,
    });
    // newest first, so the second row is entry 2
    await user.click(edits[1]);

    const dialog = screen.getByRole("dialog");
    const weight = within(dialog).getByLabelText("Weight");
    expect(weight).toHaveValue(179.5);
    await user.clear(weight);
    await user.type(weight, "179.2");
    // clear the time of day
    await user.click(within(dialog).getByRole("radio", { name: /morning/i }));
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));

    expect(mockUpdate).toHaveBeenCalledWith(
      {
        id: "2",
        data: expect.objectContaining({
          value: 179.2,
          timeOfDay: null,
          conditions: "Fasted",
        }),
      },
      expect.any(Object),
    );
  });

  it("asks before deleting, then deletes the right weigh-in", async () => {
    const user = userEvent.setup();
    render(<RouteComponent />);
    const deletes = within(history()).getAllByRole("button", {
      name: /^delete weigh-in/i,
    });
    await user.click(deletes[2]);
    expect(mockDelete).not.toHaveBeenCalled();

    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(mockDelete).toHaveBeenCalledWith("3", expect.any(Object));
  });

  it("shows an empty state with no weigh-ins", () => {
    mockEntriesHook([]);
    render(<RouteComponent />);
    expect(screen.getByText(/no weigh-ins yet/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /log weight/i }),
    ).toBeInTheDocument();
  });

  it("shows loading placeholders", () => {
    mockEntriesHook(undefined, true);
    render(<RouteComponent />);
    expect(screen.getAllByLabelText("Loading").length).toBeGreaterThan(0);
  });
});
