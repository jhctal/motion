import { useId, useState } from "react";
import { PencilIcon, ScaleIcon } from "lucide-react";
import {
  useCreateBodyMeasurement,
  useUpdateBodyMeasurement,
  type BodyMeasurement,
} from "../../api/body-measurements/use-body-measurements";
import cn from "../../utils/cn";
import { getErrorMessage } from "../../utils/api-error";
import { formatNumber } from "../../utils/format-date";
import { localDateKey } from "../../utils/sleep";
import {
  CONDITIONS,
  TIMES_OF_DAY,
  weighInKey,
  type TimeOfDay,
  type WeightUnit,
} from "../../utils/weight";
import { FormError } from "../auth-layout";
import Button from "../button/button";
import Input from "../form/input";
import Textarea from "../form/textarea";
import Modal from "../modal";
import { SegmentedControl } from "../widgets/widget-card";

const UNITS = [
  { label: "kg", value: "kg" },
  { label: "lbs", value: "lbs" },
] as const;

function timeOfDayNow(now = new Date()): TimeOfDay {
  const h = now.getHours();
  return h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
}

// One decimal, without trailing zeros, for prefilling the input
const valueText = (n: number) => String(Math.round(n * 10) / 10);

// A fresh form for a new weigh-in (starting from the last weight, since
// it's usually close), or the entry's values when editing
const initialForm = (
  unit: WeightUnit,
  entry?: BodyMeasurement,
  lastValue?: number,
) =>
  entry
    ? {
        value: valueText(entry.value),
        unit: (entry.unit === "lbs" ? "lbs" : "kg") as WeightUnit,
        date: weighInKey(entry),
        timeOfDay: entry.timeOfDay ?? "",
        conditions: entry.conditions ?? "",
        notes: entry.notes ?? "",
      }
    : {
        value: lastValue ? valueText(lastValue) : "",
        unit,
        date: localDateKey(new Date()),
        timeOfDay: timeOfDayNow() as string,
        conditions: "",
        notes: "",
      };

const chip =
  "rounded-lg border px-2 py-2 text-xs font-medium transition-colors cursor-pointer";
const chipOn =
  "border-orange-500 bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400";
const chipOff =
  "border-gray-200 text-gray-500 hover:border-orange-300 dark:border-zinc-700 dark:text-gray-400";

// Logs a new weigh-in, or edits `entry` when given. The caller keys this by
// the entry's id so the form starts from the right values each time.
export function LogWeightModal({
  open,
  onClose,
  unit,
  entry,
  lastValue,
}: {
  open: boolean;
  onClose: () => void;
  // the user's preferred unit, for new weigh-ins
  unit: WeightUnit;
  entry?: BodyMeasurement;
  // the latest weight in `unit`, to start a new weigh-in from
  lastValue?: number;
}) {
  const titleId = useId();
  const createEntry = useCreateBodyMeasurement();
  const updateEntry = useUpdateBodyMeasurement();
  const save = entry ? updateEntry : createEntry;
  const [form, setForm] = useState(() => initialForm(unit, entry, lastValue));
  const set = (field: keyof typeof form, value: string) =>
    setForm((f) => ({ ...f, [field]: value }));

  const value = Number(form.value);
  const valid = Number.isFinite(value) && value > 0;
  const diff = !entry && lastValue && valid ? value - lastValue : null;

  const close = () => {
    save.reset();
    setForm(initialForm(unit, entry, lastValue));
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    const data = {
      measurementType: "weight" as const,
      value,
      unit: form.unit,
      measuredDate: form.date,
    };
    if (entry) {
      // send cleared text as "" so it's actually removed
      updateEntry.mutate(
        {
          id: entry._id,
          data: {
            ...data,
            timeOfDay: form.timeOfDay || null,
            conditions: form.conditions.trim(),
            notes: form.notes.trim(),
          },
        },
        { onSuccess: close },
      );
    } else {
      createEntry.mutate(
        {
          ...data,
          timeOfDay: form.timeOfDay || undefined,
          conditions: form.conditions.trim() || undefined,
          notes: form.notes.trim() || undefined,
        },
        { onSuccess: close },
      );
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      labelledBy={titleId}
      className="max-w-md max-h-[90dvh]"
    >
      <div className="flex items-center gap-3">
        <span className="size-10 shrink-0 grid place-items-center rounded-full bg-orange-50 text-orange-500 dark:bg-orange-500/15 dark:text-orange-400">
          {entry ? (
            <PencilIcon size={18} aria-hidden="true" />
          ) : (
            <ScaleIcon size={18} aria-hidden="true" />
          )}
        </span>
        <h2
          id={titleId}
          className="text-base font-semibold text-gray-900 dark:text-white"
        >
          {entry ? "Edit weigh-in" : "Log weight"}
        </h2>
      </div>

      <form
        onSubmit={handleSubmit}
        className="-mx-1 px-1 flex flex-col gap-4 overflow-y-auto overscroll-contain"
      >
        <fieldset className="flex flex-col gap-4" disabled={save.isPending}>
          {/* the number is the point of the form, so it's big */}
          <div className="flex flex-col gap-2 rounded-lg bg-orange-50 px-4 py-4 dark:bg-orange-500/10">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor={`${titleId}-weight`} className="text-sm font-medium">
                Weight
              </label>
              <SegmentedControl
                label="Unit"
                options={UNITS}
                value={form.unit}
                onChange={(u) => set("unit", u)}
              />
            </div>
            <div className="flex items-baseline gap-2">
              <input
                id={`${titleId}-weight`}
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                required
                autoComplete="off"
                data-autofocus
                value={form.value}
                onChange={(e) => set("value", e.target.value)}
                onFocus={(e) => e.target.select()}
                placeholder="0.0"
                className="w-full min-w-0 bg-transparent text-5xl font-semibold tracking-tight tabular-nums text-gray-900 outline-none placeholder:text-gray-300 dark:text-white dark:placeholder:text-zinc-600 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
              <span className="text-lg font-medium text-gray-400">
                {form.unit}
              </span>
            </div>
            {diff !== null && form.unit === unit && (
              <p
                className="text-sm tabular-nums text-gray-600 dark:text-gray-300"
                aria-live="polite"
              >
                {Math.abs(diff) < 0.05
                  ? "Same as last time"
                  : `${diff > 0 ? "+" : "−"}${formatNumber(Math.abs(diff), { maximumFractionDigits: 1 })} ${unit} since last time`}
              </p>
            )}
          </div>

          <Input
            label="Date"
            type="date"
            value={form.date}
            max={localDateKey(new Date())}
            onChange={(e) => set("date", e.target.value)}
            required
          />

          <div
            role="radiogroup"
            aria-label="Time of day"
            className="flex flex-col gap-1.5"
          >
            <span className="text-sm font-medium">
              Time of day{" "}
              <span className="font-normal text-gray-400">(optional)</span>
            </span>
            <div className="grid grid-cols-3 gap-2">
              {TIMES_OF_DAY.map((t) => {
                const selected = form.timeOfDay === t;
                return (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    // tap again to clear
                    onClick={() => set("timeOfDay", selected ? "" : t)}
                    className={cn(chip, "capitalize", selected ? chipOn : chipOff)}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Input
              label="Conditions (optional)"
              value={form.conditions}
              onChange={(e) => set("conditions", e.target.value)}
              placeholder="e.g. fasted"
            />
            {/* quick picks that fill in the conditions */}
            <div role="group" aria-label="Common conditions" className="flex flex-wrap gap-2">
              {CONDITIONS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={form.conditions === c}
                  onClick={() => set("conditions", c)}
                  className={cn(
                    chip,
                    "py-1",
                    form.conditions === c ? chipOn : chipOff,
                  )}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <Textarea
            label="Notes (optional)"
            rows={2}
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
          />
        </fieldset>

        <FormError
          message={save.error ? getErrorMessage(save.error) : undefined}
        />

        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" onClick={close}>
            Cancel
          </Button>
          <Button
            type="submit"
            className="flex-1"
            disabled={save.isPending || !valid}
          >
            {save.isPending ? "Saving…" : entry ? "Save changes" : "Save"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
