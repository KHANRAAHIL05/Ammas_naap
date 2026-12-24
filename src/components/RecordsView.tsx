import { useMemo, useState } from 'react';
import { Camera, ChevronRight, Palette, Plus, Search, X } from 'lucide-react';
import type { CustomerRecord, OrderStatus } from '../types/ledger';
import type { AppThemeId } from '../utils/themes';
import { ThemePicker } from './ThemePicker';
import {
  formatPhoneDisplay,
  getBookInfo,
  getHighestSerialNumber,
  ORDER_STATUSES,
  searchRecords,
  summarizeBooks,
} from '../utils/ledgerMath';

interface RecordsViewProps {
  records: CustomerRecord[];
  currentTheme: AppThemeId;
  onSelectTheme: (theme: AppThemeId) => void;
  onSelectRecord: (record: CustomerRecord) => void;
  onStartNewWithSerial: (serial?: number) => void;
  onOpenScan: () => void;
}

const STATUS_TEXT_COLOR: Record<OrderStatus, string> = {
  Saved: 'text-ink-muted',
  Cutting: 'text-gold',
  Stitching: 'text-accent',
  Ready: 'text-forest',
  Delivered: 'text-ink-soft',
};

function getQuickMeasurePreview(record: CustomerRecord): string {
  const m = record.measurements;
  const parts: string[] = [];
  if (m.topLength) parts.push(`L ${m.topLength}"`);
  else if (m.blouseLength) parts.push(`BL ${m.blouseLength}"`);
  if (m.chest) parts.push(`Ch ${m.chest}"`);
  if (m.waist) parts.push(`W ${m.waist}"`);
  else if (m.blouseWaist) parts.push(`BW ${m.blouseWaist}"`);
  if (m.hip) parts.push(`H ${m.hip}"`);
  if (m.bottomLength) parts.push(`Bot ${m.bottomLength}"`);
  return parts.slice(0, 4).join(' · ') || 'No measurements yet';
}

export function RecordsView({
  records,
  currentTheme,
  onSelectTheme,
  onSelectRecord,
  onStartNewWithSerial,
  onOpenScan,
}: RecordsViewProps) {
  const [query, setQuery] = useState('');
  const [bookFilter, setBookFilter] = useState<number | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [showThemePicker, setShowThemePicker] = useState(false);

  const bookSummaries = useMemo(() => summarizeBooks(records), [records]);
  const highestSerial = useMemo(() => getHighestSerialNumber(records), [records]);
  const latestBookInfo = useMemo(() => getBookInfo(highestSerial), [highestSerial]);

  const filtered = useMemo(
    () => searchRecords(records, query, bookFilter, statusFilter),
    [records, query, bookFilter, statusFilter],
  );

  // If user searches a pure serial number that doesn't exist yet, offer 1-tap creation
  const searchedSerialCandidate = useMemo(() => {
    const clean = query.trim().replace(/^#/, '');
    if (!/^\d{1,7}$/.test(clean)) return null;
    const num = Number(clean);
    if (num < 1) return null;
    const exists = records.some((r) => r.serialNumber === num);
    return exists ? null : num;
  }, [query, records]);

  const hasActiveFilters = query.trim().length > 0 || bookFilter !== 'all' || statusFilter !== 'all';

  return (
    <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-6 pb-8">
      {/* Calm editorial header with unboxed tally summary */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[30px] sm:text-[36px] font-semibold leading-tight tracking-tight text-ink text-balance">
            Measurement Ledger
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-ink-muted">
            {records.length > 0 ? (
              <>
                <span className="inline-flex items-baseline gap-1">
                  <span>Latest</span>
                  <strong className="font-mono font-semibold text-ink tabular-nums">#{highestSerial}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>{latestBookInfo.label}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{records.length} {records.length === 1 ? 'record' : 'records'} saved</span>
              </>
            ) : (
              <>
                <span className="tabular-nums">0 records saved</span>
                <span aria-hidden="true">·</span>
                <span>Ready for Book 35</span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowThemePicker((prev) => !prev)}
            aria-expanded={showThemePicker}
            className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              showThemePicker
                ? 'border-accent bg-accent-tint text-accent-tint-text'
                : 'border-line-strong bg-surface text-ink hover:bg-surface-muted'
            }`}
          >
            <Palette className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Theme</span>
          </button>

          <button
            type="button"
            onClick={onOpenScan}
            className="hidden sm:inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-muted whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Camera className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Scan Register Page</span>
          </button>
        </div>
      </div>

      {showThemePicker && (
        <div className="mt-4 rounded-2xl border border-line bg-surface p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink-muted">Choose App Colors</span>
            <button
              type="button"
              onClick={() => setShowThemePicker(false)}
              className="text-xs font-medium text-accent hover:underline cursor-pointer"
            >
              Done
            </button>
          </div>
          <ThemePicker
            currentTheme={currentTheme}
            onSelectTheme={(t) => {
              onSelectTheme(t);
            }}
          />
        </div>
      )}

      {/* Prominent unified search bar: Name, Phone, or Serial # */}
      <div className="mt-6">
        <label htmlFor="ledger-search" className="sr-only">
          Search by customer name, phone number, or serial number
        </label>
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-4 h-5 w-5 text-ink-soft"
            aria-hidden="true"
          />
          <input
            id="ledger-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, phone, or serial #"
            autoComplete="off"
            className={`w-full min-h-[54px] rounded-2xl border border-line-strong bg-surface pl-12 ${
              query ? 'pr-12' : 'pr-4'
            } text-[16px] text-ink placeholder:text-ink-soft shadow-[0_1px_2px_rgba(31,29,26,0.04)] transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20`}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-1.5 flex h-[44px] w-[44px] items-center justify-center rounded-xl text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Functional interactive filter controls (Book & Status) */}
      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
          <button
            type="button"
            onClick={() => setBookFilter('all')}
            className={`min-h-[38px] rounded-lg px-3.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              bookFilter === 'all'
                ? 'bg-ink text-paper'
                : 'bg-surface-muted text-ink-muted hover:text-ink'
            }`}
          >
            All Books
          </button>
          {bookSummaries.map((b) => (
            <button
              key={b.bookNumber}
              type="button"
              onClick={() => setBookFilter(b.bookNumber)}
              className={`min-h-[38px] rounded-lg px-3.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                bookFilter === b.bookNumber
                  ? 'bg-accent text-accent-fg'
                  : 'bg-surface-muted text-ink-muted hover:text-ink'
              }`}
            >
              Book {b.bookNumber}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label htmlFor="status-filter" className="text-xs font-medium text-ink-muted whitespace-nowrap">
            Order Stage
          </label>
          <select
            id="status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as OrderStatus | 'all')}
            className="min-h-[40px] rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          >
            <option value="all">All Stages</option>
            {ORDER_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Results count */}
      {hasActiveFilters && (
        <div className="mt-4 flex items-center justify-between text-sm text-ink-muted">
          <span className="tabular-nums">
            Showing <strong className="text-ink">{filtered.length}</strong>{' '}
            {filtered.length === 1 ? 'entry' : 'entries'}
          </span>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setBookFilter('all');
              setStatusFilter('all');
            }}
            className="min-h-[36px] text-sm font-medium text-accent hover:underline cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      )}

      {/* Records grid: 1 col mobile, 2 cols tablet, 3 cols desktop */}
      {filtered.length > 0 ? (
        <div
          data-testid="records-list"
          className="mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3"
        >
          {filtered.map((record) => {
            const book = getBookInfo(record.serialNumber);
            const statusColor = STATUS_TEXT_COLOR[record.status];
            return (
              <button
                key={record.id}
                type="button"
                onClick={() => onSelectRecord(record)}
                className="group flex w-full flex-col justify-between rounded-2xl border border-line bg-surface p-4 text-left transition-all duration-150 hover:border-line-strong hover:shadow-[0_4px_16px_rgba(31,29,26,0.06)] active:scale-[0.99] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5 text-ink-muted">
                      <span className="font-mono text-[14px] font-semibold text-accent tabular-nums">
                        #{record.serialNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">Book {book.bookNumber}, P.{book.pageNumber}</span>
                    </span>
                    <span className={`font-semibold whitespace-nowrap ${statusColor}`}>
                      {record.status}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="font-display text-[19px] font-semibold leading-snug text-ink truncate">
                        {record.name}
                      </h2>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-ink-muted">
                        <span className="font-mono tabular-nums">{formatPhoneDisplay(record.phone)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{record.garmentType}</span>
                      </p>
                    </div>
                    <ChevronRight
                      className="mt-1 h-5 w-5 shrink-0 text-ink-soft transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-accent"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div className="mt-3.5 border-t border-line pt-2.5 font-mono text-[12px] text-ink-muted tabular-nums truncate">
                  {getQuickMeasurePreview(record)}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="mt-8 rounded-2xl border border-line bg-surface px-6 py-12 text-center">
          <h2 className="font-display text-xl font-semibold text-ink">
            {records.length === 0 ? 'Your ledger is empty' : 'No matching entry found'}
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-ink-muted">
            {records.length === 0
              ? 'Start adding measurements manually or scan a page from your register book.'
              : `No saved customer matched "${query || 'the selected filter'}". Check the spelling, phone digits, or serial number.`}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setBookFilter('all');
                  setStatusFilter('all');
                }}
                className="min-h-[46px] rounded-xl border border-line-strong bg-surface px-5 text-sm font-medium text-ink hover:bg-surface-muted cursor-pointer"
              >
                Show All Records
              </button>
            )}
            <button
              type="button"
              onClick={() => onStartNewWithSerial(searchedSerialCandidate ?? undefined)}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-accent px-5 text-sm font-medium text-accent-fg hover:bg-accent-dark cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>
                {searchedSerialCandidate ? `Create Entry #${searchedSerialCandidate}` : 'Add New Entry'}
              </span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
