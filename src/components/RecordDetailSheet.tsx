import { calendarLink, displayTime, displayDate, indiaDay } from '../utils/delivery';
import { GROUPS } from '../utils/ledgerMath';
import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Pencil, Phone, Trash2, X } from 'lucide-react';
import type { CustomerRecord } from '../types/ledger';
import {
  formatPhoneDisplay,
  MEASUREMENT_FIELDS,
  normalizeDigits,
  toWhatsAppNumber,
} from '../utils/ledgerMath';

interface RecordDetailSheetProps {
  record: CustomerRecord | null;
  onClose: () => void;
  onEdit: (record: CustomerRecord) => void;
  onDelete: (id: string) => void;
}

export function RecordDetailSheet({
  record,
  onClose,
  onEdit,
  onDelete,
}: RecordDetailSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setConfirmDelete(false);
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (record) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [record]);

  if (!record) {
    return <dialog ref={dialogRef} className="hidden" aria-hidden="true" />;
  }

  const phoneDigits = normalizeDigits(record.phone);
  const waNumber = toWhatsAppNumber(record.phone);
  const updatedDate = new Date(record.updatedAt).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const groups = GROUPS.map(title => ({id:title,title}));

  const filledGroups = groups
    .map((group) => ({
      ...group,
      fields: MEASUREMENT_FIELDS.filter(
        (f) => f.group === group.id && Boolean(record.measurements[f.key]?.trim()),
      ),
    }))
    .filter((g) => g.fields.length > 0);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      aria-labelledby="detail-customer-name"
      className="m-0 mt-auto w-full max-w-full rounded-t-3xl bg-surface p-0 text-ink shadow-2xl sm:m-auto sm:max-w-xl sm:rounded-3xl"
    >
      <div className="flex max-h-[90vh] flex-col">
        {/* Grab handle on mobile */}
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <div className="h-1.5 w-10 rounded-full bg-line-strong" />
        </div>

        {/* Sheet Header */}
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 pb-4 pt-3 sm:px-6 sm:pt-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-muted">
              <span className="font-mono text-[15px] font-semibold text-accent tabular-nums">
                #{record.serialNumber}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-ink">{record.status}</span>
            </div>
            <h2
              id="detail-customer-name"
              className="mt-1 font-display text-[26px] font-semibold leading-tight text-ink"
            >
              {record.name || record.phone || "Entry #"+record.serialNumber}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">{record.phone && <span className="font-mono">{formatPhoneDisplay(record.phone)}{record.garmentType && ' · '}</span>}{record.garmentType}</p>
          </div>
          <button type="button"
            onClick={onClose}
            aria-label="Close customer details"
            className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto px-5 py-5 sm:px-6 space-y-6">
          {/* Quick Contact & Edit Actions */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {phoneDigits && (
              <a
                href={`tel:${phoneDigits}`}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-3 text-sm font-medium text-ink transition-colors hover:bg-surface-muted"
              >
                <Phone className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>Call</span>
              </a>
            )}
            {waNumber && (
              <a
                href={`https://wa.me/${waNumber}?text=${encodeURIComponent(
                  `Namaste ${record.name}, regarding your order #${record.serialNumber}${record.garmentType ? ' ('+record.garmentType+')' : ''}.`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-3 text-sm font-medium text-forest transition-colors hover:bg-surface-muted"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>WhatsApp</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(record);
              }}
              className="col-span-2 sm:col-span-1 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-medium text-accent-fg transition-colors hover:bg-accent-dark cursor-pointer"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              <span>Edit Entry</span>
            </button>
          </div>

          {record.alternatePhone && (
            <p className="text-sm text-ink-muted">
              Alternate Phone:{' '}
              <span className="font-mono font-medium text-ink tabular-nums">
                {formatPhoneDisplay(record.alternatePhone)}
              </span>
            </p>
          )}

          {(record.acceptedOn || record.deliveryOn || record.garmentCount) && <section className="space-y-2 rounded-xl border border-line p-4">
            <h3 className="font-display text-lg font-semibold">Order details</h3>
            {record.garmentCount && <p>Total garments · {record.garmentCount}</p>}
            {record.acceptedOn && <p>Accepted · {displayDate(record.acceptedOn)}</p>}
            {record.deliveryOn && <p>Delivery · {displayDate(record.deliveryOn)+displayTime(record.deliveryTime)}</p>}
            {record.deliveryOn && record.deliveryOn >= indiaDay() && record.status !== 'Delivered' && <>
              <a className="flex min-h-12 items-center justify-center rounded-xl bg-accent px-3 text-accent-fg font-semibold"
                target="_blank" rel="noopener noreferrer" href={calendarLink(record.serialNumber,record.deliveryOn,record.deliveryTime)}>Add to Google Calendar</a>
              <a className="flex min-h-12 items-center justify-center rounded-xl border border-line-strong px-3 font-semibold text-accent"
                href={'/api/calendar?serial='+record.serialNumber+'&day='+record.deliveryOn+(record.deliveryTime?'&time='+record.deliveryTime:'')}>Apple Calendar / Download .ics</a>
              <p className="text-sm">Save the event in your calendar. Choose any alerts there. If the delivery changes, edit the calendar event separately.</p>
            </>}
          </section>}

          {/* Measurements grouped cleanly */}
          {filledGroups.length > 0 ? (
            <div className="space-y-5">
              {filledGroups.map((group) => (
                <div key={group.id}>
                  <h3 className="text-xs font-semibold tracking-wide text-ink-muted pb-2 border-b border-line">
                    {group.title}
                  </h3>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                    {group.fields.map((field) => (
                      <div key={field.key} className="rounded-xl bg-paper px-3 py-2.5">
                        <dt className="text-xs text-ink-muted">{field.label}</dt>
                        <dd className="mt-0.5 font-mono text-[18px] font-semibold text-ink tabular-nums">
                          {record.measurements[field.key]}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl bg-paper p-4 text-sm text-ink-muted">
              No measurements recorded yet. Tap <strong>Edit Entry</strong> to add sizes.
            </div>
          )}

          {/* Fitting notes */}
          {record.notes && (
            <div>
              <h3 className="text-xs font-semibold tracking-wide text-ink-muted pb-2 border-b border-line">
                Fitting &amp; Design Notes
              </h3>
              <p className="mt-2.5 text-[15px] leading-relaxed text-ink whitespace-pre-wrap">
                {record.notes}
              </p>
            </div>
          )}

          <p className="text-xs text-ink-soft">Last updated {updatedDate}</p>
        </div>

        {/* Safe Delete footer */}
        <div className="border-t border-line bg-paper px-5 py-3.5 sm:px-6 rounded-b-none sm:rounded-b-3xl">
          {!confirmDelete ? (
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-danger hover:bg-danger-bg cursor-pointer"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Delete Entry</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl px-4 text-sm font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink cursor-pointer"
              >
                Done
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-medium text-ink">
                Delete #{record.serialNumber} ({record.name})?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="min-h-[44px] rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium text-ink cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDelete(record.id);
                    onClose();
                  }}
                  className="min-h-[44px] rounded-xl bg-[#B83B3B] px-4 text-sm font-medium text-white hover:opacity-90 cursor-pointer"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
