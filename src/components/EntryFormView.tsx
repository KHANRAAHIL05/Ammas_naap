import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Camera, Check, ChevronDown, ChevronUp, Info } from 'lucide-react';
import type {
  CustomerRecord,
  GarmentType,
  Measurements,
  OrderStatus,
  ScanExtractedData,
} from '../types/ledger';
import {
  GARMENT_TYPES,
  getBookInfo,
  matchGarmentType,
  MEASUREMENT_FIELDS,
  ORDER_STATUSES,
  parseMeasurementValue,
  validateRecordInput,
} from '../utils/ledgerMath';

interface EntryFormViewProps {
  existingRecords: CustomerRecord[];
  editingRecord: CustomerRecord | null;
  initialSerial: number;
  prefillFromScan: ScanExtractedData | null;
  onSave: (data: Omit<CustomerRecord, 'id' | 'createdAt' | 'updatedAt'>, editingId?: string) => void;
  onCancel: () => void;
  onOpenScan: () => void;
}

export function EntryFormView({
  existingRecords,
  editingRecord,
  initialSerial,
  prefillFromScan,
  onSave,
  onCancel,
  onOpenScan,
}: EntryFormViewProps) {
  const [serialInput, setSerialInput] = useState<string>(() => {
    if (editingRecord) return String(editingRecord.serialNumber);
    if (prefillFromScan?.serialNumber) return String(prefillFromScan.serialNumber);
    return String(initialSerial);
  });
  const [name, setName] = useState<string>(() => editingRecord?.name ?? prefillFromScan?.name ?? '');
  const [phone, setPhone] = useState<string>(() => editingRecord?.phone ?? prefillFromScan?.phone ?? '');
  const [alternatePhone, setAlternatePhone] = useState<string>(() => editingRecord?.alternatePhone ?? '');
  const [garmentType, setGarmentType] = useState<GarmentType>(() => {
    if (editingRecord) return editingRecord.garmentType;
    if (prefillFromScan?.garmentType) return matchGarmentType(prefillFromScan.garmentType);
    return 'Suit / Salwar Kameez';
  });
  const [status, setStatus] = useState<OrderStatus>(() => editingRecord?.status ?? 'Saved');
  const [notes, setNotes] = useState<string>(() => editingRecord?.notes ?? prefillFromScan?.notes ?? '');
  const [measurements, setMeasurements] = useState<Measurements>(() => {
    if (editingRecord) return { ...editingRecord.measurements };
    if (prefillFromScan?.measurements) {
      const cleaned: Measurements = {};
      for (const field of MEASUREMENT_FIELDS) {
        const val = prefillFromScan.measurements[field.key];
        if (typeof val === 'string' && val.trim()) {
          cleaned[field.key] = parseMeasurementValue(val);
        }
      }
      return cleaned;
    }
    return {};
  });

  const [showBlouse, setShowBlouse] = useState<boolean>(() => {
    const gt = editingRecord?.garmentType ?? matchGarmentType(prefillFromScan?.garmentType);
    if (gt === 'Blouse' || gt === 'Lehenga / Choli') return true;
    const m = editingRecord?.measurements ?? prefillFromScan?.measurements ?? {};
    return Boolean(m.blouseLength || m.apexPoint || m.blouseWaist);
  });

  const [errors, setErrors] = useState<{ serialNumber?: string; name?: string; phone?: string }>({});

  useEffect(() => {
    if (garmentType === 'Blouse' || garmentType === 'Lehenga / Choli') {
      setShowBlouse(true);
    }
  }, [garmentType]);

  const parsedSerial = Number(serialInput);
  const liveBookInfo = useMemo(() => {
    if (!Number.isInteger(parsedSerial) || parsedSerial < 1) return null;
    return getBookInfo(parsedSerial);
  }, [parsedSerial]);

  const upperFields = useMemo(() => MEASUREMENT_FIELDS.filter((f) => f.group === 'upper'), []);
  const lowerFields = useMemo(() => MEASUREMENT_FIELDS.filter((f) => f.group === 'lower'), []);
  const blouseFields = useMemo(() => MEASUREMENT_FIELDS.filter((f) => f.group === 'blouse'), []);

  const handleMeasureChange = (key: keyof Measurements, value: string) => {
    setMeasurements((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateRecordInput(
      { serialNumber: serialInput, name, phone },
      existingRecords,
      editingRecord?.id,
    );

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    const cleanedMeasurements: Measurements = {};
    for (const field of MEASUREMENT_FIELDS) {
      const raw = measurements[field.key];
      if (raw && raw.trim()) {
        cleanedMeasurements[field.key] = parseMeasurementValue(raw);
      }
    }

    onSave(
      {
        serialNumber: Number(serialInput),
        name: name.trim(),
        phone: phone.trim(),
        alternatePhone: alternatePhone.trim() || undefined,
        garmentType,
        status,
        measurements: cleanedMeasurements,
        notes: notes.trim() || undefined,
      },
      editingRecord?.id,
    );
  };

  const isEditing = Boolean(editingRecord);

  return (
    <section className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 pt-5 pb-10">
      {/* Header row */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 -ml-2 text-sm font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back</span>
        </button>

        {!isEditing && (
          <button
            type="button"
            onClick={onOpenScan}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-line-strong bg-surface px-3.5 text-sm font-medium text-accent hover:bg-accent-tint cursor-pointer"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>Scan Page</span>
          </button>
        )}
      </div>

      <h1 className="mt-3 font-display text-[28px] sm:text-[34px] font-semibold tracking-tight text-ink">
        {isEditing ? `Edit Entry #${editingRecord?.serialNumber}` : 'New Measurement Entry'}
      </h1>
      <p className="mt-1 text-sm text-ink-muted">
        Fill in the register serial number, customer contact, and sizes in inches.
      </p>

      {/* Banner when pre-filled from Camera Scan */}
      {prefillFromScan && !isEditing && (
        <div
          role="status"
          className="mt-5 flex items-start gap-3 rounded-2xl border border-accent-tint-border bg-accent-tint px-4 py-3.5 text-sm text-accent-tint-text"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <div>
            <p className="font-semibold">Auto-filled from scanned page</p>
            <p className="mt-0.5 text-accent-tint-text">
              {prefillFromScan.confidenceNote
                ? prefillFromScan.confidenceNote
                : 'Please double-check every handwritten number and phone digit before saving.'}
            </p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-6">
        {/* Card 1: Serial & Customer Details */}
        <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-5">
          <h2 className="font-display text-lg font-semibold text-ink">
            Register &amp; Customer Details
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Serial Number */}
            <div>
              <label htmlFor="entry-serial" className="block text-sm font-medium text-ink">
                Serial Number <span className="text-accent">*</span>
              </label>
              <input
                id="entry-serial"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={serialInput}
                onChange={(e) => {
                  setSerialInput(e.target.value);
                  if (errors.serialNumber) setErrors((prev) => ({ ...prev, serialNumber: undefined }));
                }}
                placeholder="3463"
                className={`mt-1.5 w-full min-h-[50px] rounded-xl border bg-surface px-4 font-mono text-[18px] font-semibold text-ink tabular-nums focus:outline-none focus:ring-2 ${
                  errors.serialNumber
                    ? 'border-danger focus:ring-danger/20'
                    : 'border-line-strong focus:border-accent focus:ring-accent/20'
                }`}
              />
              {errors.serialNumber ? (
                <p className="mt-1.5 text-xs font-medium text-danger">{errors.serialNumber}</p>
              ) : (
                liveBookInfo && (
                  <p className="mt-1.5 text-xs text-ink-muted tabular-nums">
                    Auto-placed in <strong className="text-ink">{liveBookInfo.label}</strong> (pages {liveBookInfo.rangeStart}–{liveBookInfo.rangeEnd})
                  </p>
                )
              )}
            </div>

            {/* Order Stage */}
            <div>
              <label htmlFor="entry-status" className="block text-sm font-medium text-ink">
                Order Stage
              </label>
              <select
                id="entry-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as OrderStatus)}
                className="mt-1.5 w-full min-h-[50px] rounded-xl border border-line-strong bg-surface px-4 text-[16px] text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              >
                {ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Customer Name */}
            <div>
              <label htmlFor="entry-name" className="block text-sm font-medium text-ink">
                Customer Name <span className="text-accent">*</span>
              </label>
              <input
                id="entry-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                }}
                placeholder="e.g. Sunita Verma"
                autoComplete="off"
                className={`mt-1.5 w-full min-h-[50px] rounded-xl border bg-surface px-4 text-[16px] text-ink placeholder:text-ink-placeholder focus:outline-none focus:ring-2 ${
                  errors.name
                    ? 'border-danger focus:ring-danger/20'
                    : 'border-line-strong focus:border-accent focus:ring-accent/20'
                }`}
              />
              {errors.name && <p className="mt-1.5 text-xs font-medium text-danger">{errors.name}</p>}
            </div>

            {/* Phone Number */}
            <div>
              <label htmlFor="entry-phone" className="block text-sm font-medium text-ink">
                Contact Number <span className="text-accent">*</span>
              </label>
              <input
                id="entry-phone"
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
                }}
                placeholder="98201 44510"
                autoComplete="off"
                className={`mt-1.5 w-full min-h-[50px] rounded-xl border bg-surface px-4 font-mono text-[16px] text-ink placeholder:text-ink-placeholder tabular-nums focus:outline-none focus:ring-2 ${
                  errors.phone
                    ? 'border-danger focus:ring-danger/20'
                    : 'border-line-strong focus:border-accent focus:ring-accent/20'
                }`}
              />
              {errors.phone && <p className="mt-1.5 text-xs font-medium text-danger">{errors.phone}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Garment Type */}
            <div>
              <label htmlFor="entry-garment" className="block text-sm font-medium text-ink">
                Garment Type
              </label>
              <select
                id="entry-garment"
                value={garmentType}
                onChange={(e) => setGarmentType(e.target.value as GarmentType)}
                className="mt-1.5 w-full min-h-[50px] rounded-xl border border-line-strong bg-surface px-4 text-[16px] text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              >
                {GARMENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            {/* Alternate Phone */}
            <div>
              <label htmlFor="entry-alt-phone" className="block text-sm font-medium text-ink">
                Alternate Number <span className="text-ink-soft font-normal">(optional)</span>
              </label>
              <input
                id="entry-alt-phone"
                type="tel"
                inputMode="tel"
                value={alternatePhone}
                onChange={(e) => setAlternatePhone(e.target.value)}
                placeholder="Family / home phone"
                autoComplete="off"
                className="mt-1.5 w-full min-h-[50px] rounded-xl border border-line-strong bg-surface px-4 font-mono text-[16px] text-ink placeholder:font-sans placeholder:text-ink-placeholder tabular-nums focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </div>
          </div>
        </div>

        {/* Card 2: Upper Body / Kurti / Kameez */}
        <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-2 pb-4 border-b border-line">
            <h2 className="font-display text-lg font-semibold text-ink">
              Top / Kurti / Kameez
            </h2>
            <span className="text-xs text-ink-soft">All sizes in inches</span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4">
            {upperFields.map((field) => (
              <div key={field.key}>
                <label
                  htmlFor={`m-${field.key}`}
                  className="block text-xs font-medium text-ink-muted truncate"
                >
                  {field.label}
                </label>
                <input
                  id={`m-${field.key}`}
                  type="text"
                  inputMode="decimal"
                  value={measurements[field.key] ?? ''}
                  onChange={(e) => handleMeasureChange(field.key, e.target.value)}
                  placeholder={field.placeholder}
                  className="mt-1 w-full min-h-[48px] rounded-xl border border-line-strong bg-paper px-3.5 font-mono text-[16px] font-medium text-ink placeholder:text-ink-placeholder tabular-nums focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Card 3: Bottom / Salwar / Pant */}
        <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-2 pb-4 border-b border-line">
            <h2 className="font-display text-lg font-semibold text-ink">
              Bottom / Salwar / Pant
            </h2>
            <span className="text-xs text-ink-soft">Leave blank if not needed</span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-5">
            {lowerFields.map((field) => (
              <div key={field.key}>
                <label
                  htmlFor={`m-${field.key}`}
                  className="block text-xs font-medium text-ink-muted truncate"
                >
                  {field.label}
                </label>
                <input
                  id={`m-${field.key}`}
                  type="text"
                  inputMode="decimal"
                  value={measurements[field.key] ?? ''}
                  onChange={(e) => handleMeasureChange(field.key, e.target.value)}
                  placeholder={field.placeholder}
                  className="mt-1 w-full min-h-[48px] rounded-xl border border-line-strong bg-paper px-3.5 font-mono text-[16px] font-medium text-ink placeholder:text-ink-placeholder tabular-nums focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Card 4: Blouse / Choli (expandable) */}
        <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <button
            type="button"
            onClick={() => setShowBlouse((prev) => !prev)}
            aria-expanded={showBlouse}
            className="flex w-full min-h-[44px] items-center justify-between text-left cursor-pointer"
          >
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">
                Blouse / Choli Sizes
              </h2>
              <p className="text-xs text-ink-soft">Blouse length, dart point &amp; blouse waist</p>
            </div>
            {showBlouse ? (
              <ChevronUp className="h-5 w-5 text-ink-muted" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-5 w-5 text-ink-muted" aria-hidden="true" />
            )}
          </button>

          {showBlouse && (
            <div className="mt-4 grid grid-cols-2 gap-3.5 border-t border-line pt-4 sm:grid-cols-3">
              {blouseFields.map((field) => (
                <div key={field.key}>
                  <label
                    htmlFor={`m-${field.key}`}
                    className="block text-xs font-medium text-ink-muted"
                  >
                    {field.label}
                  </label>
                  <input
                    id={`m-${field.key}`}
                    type="text"
                    inputMode="decimal"
                    value={measurements[field.key] ?? ''}
                    onChange={(e) => handleMeasureChange(field.key, e.target.value)}
                    placeholder={field.placeholder}
                    className="mt-1 w-full min-h-[48px] rounded-xl border border-line-strong bg-paper px-3.5 font-mono text-[16px] font-medium text-ink placeholder:text-ink-placeholder tabular-nums focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Card 5: Notes */}
        <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <label htmlFor="entry-notes" className="block font-display text-lg font-semibold text-ink">
            Fitting &amp; Design Notes
          </label>
          <textarea
            id="entry-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Neck design, sleeve piping, lining, margin, delivery date..."
            className="mt-3 w-full rounded-xl border border-line-strong bg-paper p-3.5 text-[15px] text-ink placeholder:text-ink-placeholder focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
        </div>

        {/* Submit & Cancel row */}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[52px] rounded-xl border border-line-strong bg-surface px-6 text-[15px] font-medium text-ink hover:bg-surface-muted cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-accent px-8 text-[15px] font-semibold text-accent-fg shadow-sm transition-colors hover:bg-accent-dark active:scale-[0.99] cursor-pointer"
          >
            <Check className="h-5 w-5" aria-hidden="true" />
            <span>{isEditing ? 'Save Changes' : 'Save Entry'}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
