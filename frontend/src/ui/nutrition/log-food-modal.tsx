import { useId, useState } from "react";
import { PencilIcon, SaladIcon } from "lucide-react";
import {
  useCreateNutritionLog,
  useUpdateNutritionLog,
  type NutritionLog,
} from "../../api/nutrition/use-nutrition-logs";
import cn from "../../utils/cn";
import { getErrorMessage } from "../../utils/api-error";
import { formatNumber } from "../../utils/format-date";
import {
  FOOD_CATEGORIES,
  MACROS,
  MEALS,
  dayKey,
  macroCalories,
  type Macro,
} from "../../utils/nutrition";
import { localDateKey } from "../../utils/sleep";
import { FormError } from "../auth-layout";
import Button from "../button/button";
import Input from "../form/input";
import Textarea from "../form/textarea";
import Modal from "../modal";
import { MacroStrip } from "./macros";
import { CATEGORY_ICONS, MACRO_STYLES } from "./styles";

// A sensible meal for the time of day, so a new entry is often one tap
function mealForNow(now = new Date()) {
  const h = now.getHours();
  if (h >= 5 && h < 11) return "Breakfast";
  if (h >= 11 && h < 15) return "Lunch";
  if (h >= 17 && h < 22) return "Dinner";
  return "Snack";
}

const numberText = (n?: number) => (n ? String(n) : "");

// A fresh form for a new entry, or the log's values when editing
const initialForm = (log?: NutritionLog) => ({
  date: log ? dayKey(log) : localDateKey(new Date()),
  label: log ? (log.label ?? "") : mealForNow(),
  category: log?.category ?? "",
  calories: numberText(log?.calories),
  protein: numberText(log?.protein),
  carbs: numberText(log?.carbs),
  fat: numberText(log?.fat),
  notes: log?.notes ?? "",
});

const chip =
  "rounded-lg border text-xs font-medium transition-colors cursor-pointer";
const chipOn =
  "border-orange-500 bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400";
const chipOff =
  "border-gray-200 text-gray-500 hover:border-orange-300 dark:border-zinc-700 dark:text-gray-400";

// Logs new food, or edits `log` when given. The caller keys this by the
// log's id so the form starts from the right values each time.
export function LogFoodModal({
  open,
  onClose,
  log,
}: {
  open: boolean;
  onClose: () => void;
  log?: NutritionLog;
}) {
  const titleId = useId();
  const createLog = useCreateNutritionLog();
  const updateLog = useUpdateNutritionLog();
  const save = log ? updateLog : createLog;
  const [form, setForm] = useState(() => initialForm(log));
  const set = (field: keyof typeof form, value: string) =>
    setForm((f) => ({ ...f, [field]: value }));

  const macros = {
    protein: Number(form.protein) || 0,
    carbs: Number(form.carbs) || 0,
    fat: Number(form.fat) || 0,
  };
  const fromMacros = Math.round(macroCalories(macros));
  const calories = Number(form.calories) || 0;
  // worth a nudge when the two disagree by more than ~15%
  const mismatch =
    fromMacros > 0 &&
    calories > 0 &&
    Math.abs(fromMacros - calories) / calories > 0.15;

  const close = () => {
    save.reset();
    setForm(initialForm(log));
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data = {
      date: form.date,
      calories: calories || fromMacros,
      ...macros,
    };
    if (log) {
      // send cleared text as "" so it's actually removed
      updateLog.mutate(
        {
          id: log._id,
          ...data,
          label: form.label.trim(),
          category: form.category || null,
          notes: form.notes.trim(),
        },
        { onSuccess: close },
      );
    } else {
      createLog.mutate(
        {
          ...data,
          label: form.label.trim() || undefined,
          category: form.category || undefined,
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
      className="max-w-lg max-h-[90dvh]"
    >
      <div className="flex items-center gap-3">
        <span className="size-10 shrink-0 grid place-items-center rounded-full bg-orange-50 text-orange-500 dark:bg-orange-500/15 dark:text-orange-400">
          {log ? (
            <PencilIcon size={18} aria-hidden="true" />
          ) : (
            <SaladIcon size={18} aria-hidden="true" />
          )}
        </span>
        <h2
          id={titleId}
          className="text-base font-semibold text-gray-900 dark:text-white"
        >
          {log ? "Edit food" : "Log food"}
        </h2>
      </div>

      <form
        onSubmit={handleSubmit}
        className="-mx-1 px-1 flex flex-col gap-4 overflow-y-auto overscroll-contain"
      >
        <fieldset className="flex flex-col gap-4" disabled={save.isPending}>
          <div className="grid grid-cols-[1fr_auto] gap-3 items-end">
            <Input
              label="Name"
              value={form.label}
              onChange={(e) => set("label", e.target.value)}
              placeholder="e.g. Lunch, chicken wrap"
            />
            <Input
              label="Date"
              type="date"
              value={form.date}
              max={localDateKey(new Date())}
              onChange={(e) => set("date", e.target.value)}
              required
            />
          </div>
          {/* quick picks that fill in the name */}
          <div
            role="group"
            aria-label="Meal"
            className="-mt-2 grid grid-cols-4 gap-2"
          >
            {MEALS.map((meal) => (
              <button
                key={meal}
                type="button"
                aria-pressed={form.label === meal}
                // select-only: the time-of-day default is often already
                // picked, and tapping it shouldn't clear it
                onClick={() => set("label", meal)}
                className={cn(
                  chip,
                  "py-2",
                  form.label === meal ? chipOn : chipOff,
                )}
              >
                {meal}
              </button>
            ))}
          </div>

          <div
            role="radiogroup"
            aria-label="Category"
            className="flex flex-col gap-1.5"
          >
            <span className="text-sm font-medium">
              Category{" "}
              <span className="font-normal text-gray-400">(optional)</span>
            </span>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
              {FOOD_CATEGORIES.map((c) => {
                const Icon = CATEGORY_ICONS[c];
                const selected = form.category === c;
                return (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    // tap again to clear
                    onClick={() => set("category", selected ? "" : c)}
                    className={cn(
                      chip,
                      "flex flex-col items-center gap-1 px-1 py-2 capitalize",
                      selected ? chipOn : chipOff,
                    )}
                  >
                    <Icon size={18} aria-hidden="true" />
                    {c}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Input
              label="Calories"
              type="number"
              inputMode="numeric"
              min={0}
              value={form.calories}
              onChange={(e) => set("calories", e.target.value)}
              placeholder={fromMacros ? String(fromMacros) : "kcal"}
              // can be left empty when macros are given
              required={fromMacros === 0}
            />
            {MACROS.map((m: Macro) => (
              <Input
                key={m}
                label={`${MACRO_STYLES[m].label} (g)`}
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                value={form[m]}
                onChange={(e) => set(m, e.target.value)}
                placeholder="0"
              />
            ))}
          </div>

          {/* live check of the macros against the calories */}
          {fromMacros > 0 && (
            <div
              className="flex flex-col gap-2 rounded-lg bg-orange-50 px-4 py-3 dark:bg-orange-500/10"
              aria-live="polite"
            >
              <MacroStrip totals={macros} className="h-2" />
              <div className="flex items-center justify-between gap-3 text-sm text-gray-700 dark:text-gray-300">
                <p>
                  Macros add up to{" "}
                  <span className="font-semibold tabular-nums text-gray-900 dark:text-white">
                    {formatNumber(fromMacros)} kcal
                  </span>
                  {!calories && (
                    <span className="text-gray-500 dark:text-gray-400">
                      {" "}
                      · used as the total
                    </span>
                  )}
                </p>
                {mismatch && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="shrink-0 text-orange-600 dark:text-orange-400"
                    onClick={() => set("calories", String(fromMacros))}
                  >
                    Use this
                  </Button>
                )}
              </div>
            </div>
          )}

          <Textarea
            label="Notes (optional)"
            rows={2}
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
            placeholder="e.g. eating out, high protein day"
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
            disabled={save.isPending || (!calories && !fromMacros)}
          >
            {save.isPending ? "Saving…" : log ? "Save changes" : "Save"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
