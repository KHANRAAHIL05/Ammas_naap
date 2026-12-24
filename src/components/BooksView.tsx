import { useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileSpreadsheet,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CustomerRecord } from '../types/ledger';
import type { AppThemeId } from '../utils/themes';
import { triggerFileDownload } from '../utils/imageHelper';
import { ThemePicker } from './ThemePicker';
import {
  buildGptHandoffPrompt,
  getBookInfo,
  getBookRange,
  getHighestSerialNumber,
  normalizeImportedRecords,
  PAGES_PER_BOOK,
  recordsToCsv,
  summarizeBooks,
} from '../utils/ledgerMath';

interface BooksViewProps {
  records: CustomerRecord[];
  currentTheme: AppThemeId;
  onSelectTheme: (theme: AppThemeId) => void;
  onSelectRecord: (record: CustomerRecord) => void;
  onStartNewWithSerial: (serial: number) => void;
  onImportRecords: (incoming: CustomerRecord[], mode: 'merge' | 'replace') => void;
  onClearAll: () => void;
  onNotify: (message: string) => void;
}

export function BooksView({
  records,
  currentTheme,
  onSelectTheme,
  onSelectRecord,
  onStartNewWithSerial,
  onImportRecords,
  onClearAll,
  onNotify,
}: BooksViewProps) {
  const highestSerial = useMemo(() => getHighestSerialNumber(records), [records]);
  const defaultBook = useMemo(() => getBookInfo(highestSerial).bookNumber, [highestSerial]);
  const [selectedBook, setSelectedBook] = useState<number>(defaultBook);

  const importInputRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<CustomerRecord[] | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [showPromptText, setShowPromptText] = useState(false);

  const summaries = useMemo(() => summarizeBooks(records), [records]);
  const { rangeStart, rangeEnd } = useMemo(() => getBookRange(selectedBook), [selectedBook]);

  const recordsBySerial = useMemo(() => {
    const map = new Map<number, CustomerRecord>();
    for (const r of records) {
      map.set(r.serialNumber, r);
    }
    return map;
  }, [records]);

  const filledInSelectedBook = useMemo(() => {
    let count = 0;
    for (let s = rangeStart; s <= rangeEnd; s += 1) {
      if (recordsBySerial.has(s)) count += 1;
    }
    return count;
  }, [rangeStart, rangeEnd, recordsBySerial]);

  const gptPrompt = useMemo(() => buildGptHandoffPrompt(records), [records]);

  const handleExportJson = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(
      JSON.stringify(records, null, 2),
      `ammas-naap-backup-${dateStamp}.json`,
      'application/json',
    );
    onNotify('JSON backup downloaded.');
  };

  const handleExportCsv = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(
      recordsToCsv(records),
      `ammas-naap-ledger-${dateStamp}.csv`,
      'text/csv;charset=utf-8',
    );
    onNotify('CSV spreadsheet downloaded.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const valid = normalizeImportedRecords(parsed);
      if (valid.length === 0) {
        onNotify('No valid records found in that backup file.');
        return;
      }
      setPendingImport(valid);
    } catch {
      onNotify("Could not read that file. Please choose an Amma's Naap JSON backup.");
    }
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(gptPrompt);
      setCopiedPrompt(true);
      onNotify('ChatGPT prompt copied.');
      window.setTimeout(() => setCopiedPrompt(false), 2500);
    } catch {
      setShowPromptText(true);
      onNotify('Tap inside the prompt box to select and copy.');
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-6 pb-10 space-y-8">
      <div>
        <h1 className="font-display text-[30px] sm:text-[36px] font-semibold tracking-tight text-ink">
          Books &amp; Tally
        </h1>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-ink-muted">
          <span>100 pages per register book</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">Currently at #{highestSerial} (Book {defaultBook})</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{records.length} digital entries</span>
        </p>
      </div>

      {/* Main 2-column layout on desktop */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Interactive 100-page Book Grid */}
        <div className="lg:col-span-7 rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-[22px] font-semibold text-ink">
                Book {selectedBook}
              </h2>
              <p className="mt-0.5 text-sm text-ink-muted tabular-nums">
                Serials #{rangeStart}–#{rangeEnd} · {filledInSelectedBook} of {PAGES_PER_BOOK} digitized
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous book"
                disabled={selectedBook <= 1}
                onClick={() => setSelectedBook((b) => Math.max(1, b - 1))}
                className="flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-line bg-surface text-ink hover:bg-surface-muted disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next book"
                onClick={() => setSelectedBook((b) => b + 1)}
                className="flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-line bg-surface text-ink hover:bg-surface-muted cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Saved book quick-switch */}
          {summaries.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {summaries.map((b) => (
                <button
                  key={b.bookNumber}
                  type="button"
                  onClick={() => setSelectedBook(b.bookNumber)}
                  className={`min-h-[36px] rounded-lg px-3 text-xs font-medium transition-colors cursor-pointer ${
                    selectedBook === b.bookNumber
                      ? 'bg-accent text-accent-fg'
                      : 'bg-surface-muted text-ink-muted hover:text-ink'
                  }`}
                >
                  Book {b.bookNumber} ({b.entryCount})
                </button>
              ))}
            </div>
          )}

          {/* 100-page grid */}
          <div
            data-testid="book-page-grid"
            className="mt-5 grid grid-cols-5 gap-1.5 sm:grid-cols-10"
          >
            {Array.from({ length: PAGES_PER_BOOK }, (_, idx) => {
              const pageNum = idx + 1;
              const serial = rangeStart + idx;
              const record = recordsBySerial.get(serial);
              return (
                <button
                  key={serial}
                  type="button"
                  title={record ? `#${serial} — ${record.name}` : `Add entry #${serial}`}
                  aria-label={
                    record
                      ? `Serial ${serial}, ${record.name}`
                      : `Empty page ${pageNum}, serial ${serial}. Tap to add entry.`
                  }
                  onClick={() => {
                    if (record) {
                      onSelectRecord(record);
                    } else {
                      onStartNewWithSerial(serial);
                    }
                  }}
                  className={`flex h-[42px] sm:h-[38px] items-center justify-center rounded-lg font-mono text-xs font-medium tabular-nums transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    record
                      ? 'bg-accent text-accent-fg hover:bg-accent-dark'
                      : 'border border-line bg-paper text-ink-muted hover:border-accent/50 hover:text-accent'
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}
          </div>

          <p className="mt-4 text-xs text-ink-soft">
            Filled teal-sage pages open the saved customer. Tap any blank page number to enter that serial number right away.
          </p>
        </div>

        {/* Right: Theme, Backup & ChatGPT Expansion Tools */}
        <div className="lg:col-span-5 space-y-6">
          {/* App Theme card */}
          <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="font-display text-lg font-semibold text-ink">
              App Theme
            </h2>
            <p className="mt-1 mb-4 text-sm text-ink-muted">
              Pick a soft color theme that feels easiest to read on this phone.
            </p>
            <ThemePicker currentTheme={currentTheme} onSelectTheme={onSelectTheme} />
          </div>

          {/* Backup & Export card */}
          <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="font-display text-lg font-semibold text-ink">
              Phone Backup &amp; Export
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Records stay only on this device with no sign-in. Save a backup regularly so you never lose entries.
            </p>

            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              tabIndex={-1}
              aria-hidden="true"
              className="hidden"
            />

            <div className="mt-4 grid grid-cols-1 gap-2.5">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 text-sm font-medium text-paper hover:opacity-90 cursor-pointer"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Save Backup File (JSON)</span>
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-muted cursor-pointer"
              >
                <FileSpreadsheet className="h-4 w-4 text-forest" aria-hidden="true" />
                <span>Export Spreadsheet (CSV)</span>
              </button>

              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-muted cursor-pointer"
              >
                <Upload className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>Restore From Backup</span>
              </button>
            </div>

            {pendingImport && (
              <div className="mt-4 rounded-xl border border-accent-tint-border bg-accent-tint p-4 text-sm">
                <p className="font-semibold text-accent-tint-text">
                  Found {pendingImport.length} records in backup file.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onImportRecords(pendingImport, 'merge');
                      setPendingImport(null);
                      onNotify(`Merged ${pendingImport.length} records.`);
                    }}
                    className="min-h-[40px] rounded-lg bg-accent px-3.5 text-xs font-semibold text-accent-fg cursor-pointer"
                  >
                    Merge With Current
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onImportRecords(pendingImport, 'replace');
                      setPendingImport(null);
                      onNotify(`Restored ${pendingImport.length} records.`);
                    }}
                    className="min-h-[40px] rounded-lg border border-accent bg-surface px-3.5 text-xs font-semibold text-accent cursor-pointer"
                  >
                    Replace All
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingImport(null)}
                    className="min-h-[40px] rounded-lg px-3 text-xs font-medium text-ink-muted cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Clear utility (only when records exist) */}
            {records.length > 0 && (
              <div className="mt-5 border-t border-line pt-4">
                {!confirmClear ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-danger hover:underline cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Clear All Records</span>
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-ink">
                      Remove every saved record on this phone?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmClear(false)}
                        className="min-h-[36px] rounded-lg border border-line-strong bg-surface px-3 font-medium text-ink cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClearAll();
                          onNotify('All records cleared.');
                          setConfirmClear(false);
                        }}
                        className="min-h-[36px] rounded-lg bg-[#B83B3B] px-3 font-semibold text-white cursor-pointer"
                      >
                        Confirm
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ChatGPT Project Prompt Card */}
          <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="font-display text-lg font-semibold text-ink">
              ChatGPT Expansion Prompt
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Copy this full project summary into ChatGPT whenever you want to add new features or customize the app.
            </p>

            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleCopyPrompt}
                className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-medium text-accent-fg hover:bg-accent-dark cursor-pointer"
              >
                {copiedPrompt ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Copy Full Prompt</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowPromptText((prev) => !prev)}
                className="min-h-[46px] rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-muted cursor-pointer"
              >
                {showPromptText ? 'Hide' : 'Preview'}
              </button>
            </div>

            {showPromptText && (
              <textarea
                readOnly
                aria-label="Full ChatGPT expansion prompt"
                value={gptPrompt}
                rows={12}
                onFocus={(e) => e.currentTarget.select()}
                className="mt-4 w-full rounded-xl border border-line-strong bg-paper p-3 font-mono text-[12px] leading-relaxed text-ink"
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
