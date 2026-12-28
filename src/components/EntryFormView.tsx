import { orderError, indiaDay } from '../utils/delivery';
import { useState } from 'react';
import { ArrowLeft, Camera, Check, Info } from 'lucide-react';
import type {
  CustomerRecord,
  GarmentType,
  Measurements,
  OrderStatus,
  ScanExtractedData,
} from '../types/ledger';
import {
  GROUPS, hasDetails, GARMENT_TYPES,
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
  onReload: (record:CustomerRecord)=>void;
  onCancel: () => void;
  onOpenScan: () => void;
}

export function EntryFormView({
  existingRecords,
  editingRecord,
  initialSerial,
  prefillFromScan,
  onSave,
  onReload,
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
  const [alternatePhone, setAlternatePhone] = useState<string>(() => editingRecord?.alternatePhone ?? prefillFromScan?.alternatePhone ?? '');
  const [garmentType, setGarmentType] = useState<GarmentType>(() => {
    if (editingRecord) return editingRecord.garmentType;
    if (prefillFromScan?.garmentType) return matchGarmentType(prefillFromScan.garmentType);
    return '';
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


  const [errors, setErrors] = useState<{ serialNumber?: string; name?: string; phone?: string }>({});

  const serial = serialInput.trim() || String(editingRecord?.serialNumber ?? initialSerial);
  const [count,setCount] = useState(String(editingRecord?.garmentCount ?? prefillFromScan?.garmentCount ?? ''));
  const [accepted,setAccepted] = useState(editingRecord?.acceptedOn ?? prefillFromScan?.acceptedOn ?? '');
  const [delivery,setDelivery] = useState(editingRecord?.deliveryOn ?? prefillFromScan?.deliveryOn ?? '');
  const [time,setTime] = useState(editingRecord?.deliveryTime ?? prefillFromScan?.deliveryTime ?? '');
  const order = {deliveryTime:time || undefined, garmentCount:count ? Number(count) : undefined, acceptedOn:accepted || undefined, deliveryOn:delivery || undefined};
  const issue = orderError(order);
  const latest = editingRecord && existingRecords.find(r=>r.id===editingRecord.id);
  const missing = Boolean(editingRecord && !latest);
  const changed = Boolean(latest && latest.updatedAt!==editingRecord?.updatedAt);
  const canSave = !changed && !issue && hasDetails({...order,name,phone,alternatePhone,notes,measurements});

  const handleMeasureChange = (key: keyof Measurements, value: string) => {
    setMeasurements((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    const validation = validateRecordInput(
      { serialNumber: serial, name, phone },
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
        serialNumber: Number(serial),
        name: name.trim(),
        phone: phone.trim(),
        alternatePhone: alternatePhone.trim() || undefined,
        garmentType,
        ...order,
        status,
        measurements: cleanedMeasurements,
        notes: notes.trim() || undefined,
      },
      missing ? undefined : editingRecord?.id,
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
        Enter sizes in inches.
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
                Serial Number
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
                placeholder={String(editingRecord?.serialNumber ?? initialSerial)}
                className={`mt-1.5 w-full min-h-[50px] rounded-xl border bg-surface px-4 font-mono text-[18px] font-semibold text-ink tabular-nums focus:outline-none focus:ring-2 ${
                  errors.serialNumber
                    ? 'border-danger focus:ring-danger/20'
                    : 'border-line-strong focus:border-accent focus:ring-accent/20'
                }`}
              />
              {errors.serialNumber && (
                <p className="mt-1.5 text-xs font-medium text-danger">{errors.serialNumber}</p>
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
                Customer Name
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
                Contact Number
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
                <option value="">Select garment</option>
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
                Alternate Number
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

        <fieldset className="rounded-2xl border border-line bg-surface p-4">
          <legend className="px-2 font-display text-lg font-semibold">Order details</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="min-w-0">Total garments
              <input type="number" min="1" step="1" inputMode="numeric" value={count} onChange={e=>setCount(e.target.value)}
                className="mt-2 block w-full h-12 rounded-xl border border-line-strong bg-surface px-3"/>
            </label>
            <div className="min-w-0">
              <label>Accepted on
                <input type="date" value={accepted} onChange={e=>setAccepted(e.target.value)}
                  className="mt-2 block min-w-0 w-full h-12 rounded-xl border border-line-strong bg-surface px-3"/>
              </label>
              <button type="button" className="min-h-11 px-2 text-accent font-semibold" onClick={()=>setAccepted(indiaDay())}>Use today</button>
            </div>
            <label className="min-w-0">Delivery date
              <input type="date" value={delivery} min={accepted} onChange={e=>{setDelivery(e.target.value);if(!e.target.value)setTime('');}}
                className="mt-2 block min-w-0 w-full h-12 rounded-xl border border-line-strong bg-surface px-3"/>
            </label>
            <label className="min-w-0">Delivery time (India)
              <input type="time" value={time} disabled={!delivery} onChange={e=>setTime(e.target.value)}
                className="mt-2 block min-w-0 w-full h-12 rounded-xl border border-line-strong bg-surface px-3 disabled:opacity-50"/>
            </label>
          </div>
          {issue && <p role="alert" className="text-red-800 bg-white p-2">{issue}</p>}
        </fieldset>

        {GROUPS.map(group => {
          const fields = MEASUREMENT_FIELDS.filter(field => field.group === group &&
            (group !== 'Earlier measurements' || editingRecord?.measurements[field.key] || prefillFromScan?.measurements?.[field.key]));
          if (!fields.length) return null;
          return (
            <section key={group} aria-label={group} className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
              <h2 className="font-display text-2xl font-semibold text-accent border-b border-line pb-3">{group}</h2>
              <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3">
                {fields.map(({key,label}) => (
                  <label key={key} className="flex min-w-0 flex-col justify-end gap-2 text-[15px] font-semibold text-ink">
                    {label}
                    <input id={'measurement-'+key} type="text" maxLength={64}
                      inputMode={['zipper','plates','salwarBlouse','plazoBlouse','salwarLehnga','plazoLehnga'].includes(key) ? 'text' : 'decimal'}
                      value={measurements[key] ?? ''} autoComplete="off"
                      onChange={e=>handleMeasureChange(key,e.target.value)}
                      className="w-full min-w-0 h-[52px] rounded-xl border border-line-strong bg-paper px-3 font-mono text-lg focus:outline-none focus:ring-2 focus:ring-accent"/>
                  </label>
                ))}
              </div>
            </section>
          );
        })}
        {/* Card 5: Notes */}
        <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <label htmlFor="entry-notes" className="block font-display text-lg font-semibold text-ink">
            Note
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

        {missing && <p role="alert" className="rounded-xl bg-surface p-4 text-ink">
          This entry is no longer in the database. Save it as a new entry only if you want to put it back.
        </p>}
        {changed && latest && <div role="alert" className="rounded-xl bg-surface p-4 text-ink">
          <p>This entry was updated elsewhere. Copy any edits you need before loading the latest version.</p>
          <button type="button" className="min-h-12 font-semibold text-accent" onClick={()=>onReload(latest)}>Discard my edits and load latest</button>
        </div>}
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
            type="submit" disabled={!canSave}
            className="disabled:opacity-50 disabled:cursor-not-allowed inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-accent px-8 text-[15px] font-semibold text-accent-fg shadow-sm transition-colors hover:bg-accent-dark active:scale-[0.99] cursor-pointer"
          >
            <Check className="h-5 w-5" aria-hidden="true" />
            <span>{missing ? 'Save as new entry' : isEditing ? 'Save Changes' : 'Save Entry'}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
