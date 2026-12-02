import { useId, useState } from "react";
import { RulerIcon } from "lucide-react";
import { useCreateBodyMeasurement } from "../../api/body-measurements/use-body-measurements";
import { getErrorMessage } from "../../utils/api-error";
import { formatNumber } from "../../utils/format-date";
import {
  BODY_PARTS,
  bodyPart,
  convertMeasurement,
  unitLabel,
  type BodyPart,
  type MeasurementUnit,
} from "../../utils/measurements";
import { localDateKey } from "../../utils/sleep";
import { FormError } from "../auth-layout";
import Button from "../button/button";
import Input from "../form/input";
import Textarea from "../form/textarea";
import Modal from "../modal";
import { SegmentedControl } from "../widgets/widget-card";

const GROUPS: { label: string; parts: BodyPart[] }[] = [
  { label: "Body composition", parts: ["body-fat", "muscle-mass"] },
  { label: "Upper body", parts: ["neck", "chest", "bicep", "forearm"] },
  { label: "Lower body", parts: ["waist", "hips", "thigh", "calf"] },
];

const LENGTH_UNITS = [
  { label: "cm", value: "cm" },
  { label: "in", value: "inches" },
] as const;
const MASS_UNITS = [
  { label: "kg", value: "kg" },
  { label: "lbs", value: "lbs" },
] as const;

const fmt = (v: number) => formatNumber(v, { maximumFractionDigits: 1 });

// A tape-measure session: fill in whichever parts you measured and each
// becomes its own entry on the same date
export function LogMeasurementsModal({
  open,
  onClose,
  lengthUnit,
  massUnit,
  latest,
  initialPart,
}: {
  open: boolean;
  onClose: () => void;
  // the user's preferred units, to start with
  lengthUnit: "cm" | "inches";
  massUnit: "kg" | "lbs";
  // each part's latest value and its unit, shown as a reference
  latest: Partial<Record<BodyPart, { value: number; unit: MeasurementUnit }>>;
  // focused first, e.g. the part selected on the page
  initialPart?: BodyPart;
}) {
  const titleId = useId();
  const createEntry = useCreateBodyMeasurement();
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [units, setUnits] = useState({ length: lengthUnit, mass: massUnit });
  const [values, setValues] = useState<Partial<Record<BodyPart, string>>>({});
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const unitFor = (part: BodyPart): MeasurementUnit => {
    const { kind } = bodyPart(part);
    return kind === "percent" ? "percent" : kind === "mass" ? units.mass : units.length;
  };

  const filled = BODY_PARTS.filter((p) => {
    const n = Number(values[p.type]);
    return values[p.type]?.trim() && Number.isFinite(n) && n > 0;
  });

  const close = () => {
    setDate(localDateKey(new Date()));
    setUnits({ length: lengthUnit, mass: massUnit });
    setValues({});
    setNotes("");
    setError(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!filled.length) return;
    setSaving(true);
    setError(null);
    try {
      await Promise.all(
        filled.map((p) =>
          createEntry.mutateAsync({
            measurementType: p.type,
            value: Number(values[p.type]),
            unit: unitFor(p.type),
            measuredDate: date,
            notes: notes.trim() || undefined,
          }),
        ),
      );
      close();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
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
          <RulerIcon size={18} aria-hidden="true" />
        </span>
        <div>
          <h2
            id={titleId}
            className="text-base font-semibold text-gray-900 dark:text-white"
          >
            Log measurements
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Fill in the ones you measured. Leave the rest blank.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="-mx-1 px-1 flex flex-col gap-4 overflow-y-auto overscroll-contain"
      >
        <fieldset className="flex flex-col gap-4" disabled={saving}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <Input
              label="Date"
              type="date"
              value={date}
              max={localDateKey(new Date())}
              onChange={(e) => setDate(e.target.value)}
              required
            />
            <div className="flex items-center gap-2">
              <SegmentedControl
                label="Length unit"
                options={LENGTH_UNITS}
                value={units.length}
                onChange={(u) => setUnits((x) => ({ ...x, length: u }))}
              />
              <SegmentedControl
                label="Mass unit"
                options={MASS_UNITS}
                value={units.mass}
                onChange={(u) => setUnits((x) => ({ ...x, mass: u }))}
              />
            </div>
          </div>

          {GROUPS.map((group) => (
            <div key={group.label} className="flex flex-col gap-2">
              <h3 className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
                {group.label}
              </h3>
              <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
                {group.parts.map((part) => {
                  const { label } = bodyPart(part);
                  const unit = unitFor(part);
                  const last = latest[part];
                  const lastValue = last
                    ? convertMeasurement(last.value, last.unit, unit)
                    : null;
                  return (
                    <div key={part} className="flex flex-col gap-1">
                      <Input
                        label={`${label} (${unitLabel(unit)})`}
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step="any"
                        data-autofocus={part === initialPart ? true : undefined}
                        value={values[part] ?? ""}
                        onChange={(e) =>
                          setValues((v) => ({ ...v, [part]: e.target.value }))
                        }
                        placeholder={lastValue !== null ? fmt(lastValue) : "–"}
                      />
                      {lastValue !== null && (
                        <span className="text-[11px] tabular-nums text-gray-400 dark:text-gray-500">
                          Last {fmt(lastValue)} {unitLabel(unit)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          <Textarea
            label="Notes (optional)"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. morning, relaxed"
          />
        </fieldset>

        <FormError message={error ? getErrorMessage(error) : undefined} />

        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" onClick={close}>
            Cancel
          </Button>
          <Button
            type="submit"
            className="flex-1"
            disabled={saving || filled.length === 0}
          >
            {saving
              ? "Saving…"
              : filled.length > 1
                ? `Save ${filled.length} measurements`
                : "Save"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
