import { useId, useState } from "react";
import { PencilIcon } from "lucide-react";
import {
  useUpdateBodyMeasurement,
  type BodyMeasurement,
} from "../../api/body-measurements/use-body-measurements";
import { getErrorMessage } from "../../utils/api-error";
import {
  UNITS_FOR,
  bodyPart,
  measuredKey,
  unitLabel,
  type BodyPart,
} from "../../utils/measurements";
import { localDateKey } from "../../utils/sleep";
import { FormError } from "../auth-layout";
import Button from "../button/button";
import Input from "../form/input";
import Textarea from "../form/textarea";
import Modal from "../modal";
import { SegmentedControl } from "../widgets/widget-card";

// Edits one entry. The caller keys this by the entry's id so the form
// starts from its values each time.
export function EditMeasurementModal({
  entry,
  onClose,
}: {
  entry: BodyMeasurement | null;
  onClose: () => void;
}) {
  const titleId = useId();
  const updateEntry = useUpdateBodyMeasurement();
  const part = entry ? bodyPart(entry.measurementType as BodyPart) : null;
  const units = part ? UNITS_FOR[part.kind] : [];
  const [form, setForm] = useState(() => ({
    value: entry ? String(entry.value) : "",
    unit: entry?.unit ?? "",
    date: entry ? measuredKey(entry) : localDateKey(new Date()),
    notes: entry?.notes ?? "",
  }));
  const set = (field: keyof typeof form, value: string) =>
    setForm((f) => ({ ...f, [field]: value }));

  const value = Number(form.value);
  const valid = Number.isFinite(value) && value > 0;

  const close = () => {
    updateEntry.reset();
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!entry || !valid) return;
    updateEntry.mutate(
      {
        id: entry._id,
        data: {
          value,
          unit: form.unit,
          measuredDate: form.date,
          // "" so clearing the notes actually removes them
          notes: form.notes.trim(),
        },
      },
      { onSuccess: close },
    );
  };

  return (
    <Modal
      open={entry !== null}
      onClose={close}
      labelledBy={titleId}
      className="max-w-sm"
    >
      <div className="flex items-center gap-3">
        <span className="size-10 shrink-0 grid place-items-center rounded-full bg-orange-50 text-orange-500 dark:bg-orange-500/15 dark:text-orange-400">
          <PencilIcon size={18} aria-hidden="true" />
        </span>
        <h2
          id={titleId}
          className="text-base font-semibold text-gray-900 dark:text-white"
        >
          Edit {part?.label.toLowerCase()}
        </h2>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <fieldset
          className="flex flex-col gap-4"
          disabled={updateEntry.isPending}
        >
          <div className="flex items-end gap-3">
            <Input
              label={part?.label}
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              required
              data-autofocus
              wrapperClassName="flex-1"
              value={form.value}
              onChange={(e) => set("value", e.target.value)}
            />
            {units.length > 1 && (
              <div className="pb-1">
                <SegmentedControl
                  label="Unit"
                  options={units.map((u) => ({ label: unitLabel(u), value: u }))}
                  value={form.unit}
                  onChange={(u) => set("unit", u)}
                />
              </div>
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
          <Textarea
            label="Notes (optional)"
            rows={2}
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
          />
        </fieldset>

        <FormError
          message={
            updateEntry.error ? getErrorMessage(updateEntry.error) : undefined
          }
        />

        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" onClick={close}>
            Cancel
          </Button>
          <Button
            type="submit"
            className="flex-1"
            disabled={updateEntry.isPending || !valid}
          >
            {updateEntry.isPending ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
