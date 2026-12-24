import type {
  BookInfo,
  BookSummary,
  CustomerRecord,
  GarmentType,
  Measurements,
  OrderStatus,
  ValidationResult,
} from '../types/ledger';

export const PAGES_PER_BOOK = 100;
export const DEFAULT_LATEST_SERIAL = 3462;
export const STORAGE_KEY = 'silai_book_records_v1';

export const GARMENT_TYPES: GarmentType[] = [
  'Suit / Salwar Kameez',
  'Kurti & Pant',
  'Blouse',
  'Lehenga / Choli',
  'Sharara / Gharara',
  'Anarkali / Gown',
  'Alteration',
  'Other',
];

export const ORDER_STATUSES: OrderStatus[] = [
  'Saved',
  'Cutting',
  'Stitching',
  'Ready',
  'Delivered',
];

export interface MeasurementFieldMeta {
  key: keyof Measurements;
  label: string;
  shortLabel: string;
  placeholder: string;
  group: 'upper' | 'lower' | 'blouse';
}

export const MEASUREMENT_FIELDS: MeasurementFieldMeta[] = [
  // Upper body / Top / Kurti / Kameez
  { key: 'topLength', label: 'Top / Kurti Length', shortLabel: 'Length', placeholder: '42', group: 'upper' },
  { key: 'chest', label: 'Chest / Bust', shortLabel: 'Chest', placeholder: '38', group: 'upper' },
  { key: 'upperChest', label: 'Upper Chest', shortLabel: 'Up. Chest', placeholder: '36.5', group: 'upper' },
  { key: 'waist', label: 'Waist', shortLabel: 'Waist', placeholder: '33', group: 'upper' },
  { key: 'hip', label: 'Hip', shortLabel: 'Hip', placeholder: '41', group: 'upper' },
  { key: 'shoulder', label: 'Shoulder (Teera)', shortLabel: 'Shoulder', placeholder: '14.5', group: 'upper' },
  { key: 'armhole', label: 'Armhole (Mudda)', shortLabel: 'Armhole', placeholder: '16.5', group: 'upper' },
  { key: 'sleeveLength', label: 'Sleeve Length', shortLabel: 'Sleeve L', placeholder: '17', group: 'upper' },
  { key: 'sleeveRound', label: 'Sleeve Round (Mori)', shortLabel: 'Sleeve R', placeholder: '11', group: 'upper' },
  { key: 'frontNeck', label: 'Front Neck Depth', shortLabel: 'F. Neck', placeholder: '6.5', group: 'upper' },
  { key: 'backNeck', label: 'Back Neck Depth', shortLabel: 'B. Neck', placeholder: '8', group: 'upper' },
  { key: 'slitLength', label: 'Chak / Slit Height', shortLabel: 'Chak', placeholder: '21', group: 'upper' },

  // Lower body / Salwar / Pant / Lehenga
  { key: 'bottomLength', label: 'Bottom / Pant Length', shortLabel: 'Bot. L', placeholder: '38', group: 'lower' },
  { key: 'bottomWaist', label: 'Belt / Bottom Waist', shortLabel: 'Belt', placeholder: '34', group: 'lower' },
  { key: 'thigh', label: 'Thigh', shortLabel: 'Thigh', placeholder: '24', group: 'lower' },
  { key: 'knee', label: 'Knee', shortLabel: 'Knee', placeholder: '16', group: 'lower' },
  { key: 'ankle', label: 'Bottom Mori / Ankle', shortLabel: 'Mori', placeholder: '13', group: 'lower' },

  // Blouse / Choli
  { key: 'blouseLength', label: 'Blouse Length', shortLabel: 'Bl. Len', placeholder: '14.5', group: 'blouse' },
  { key: 'apexPoint', label: 'Apex / Dart Point', shortLabel: 'Dart Pt', placeholder: '10', group: 'blouse' },
  { key: 'blouseWaist', label: 'Blouse Waist', shortLabel: 'Bl. Waist', placeholder: '32', group: 'blouse' },
];

/**
 * Each physical ledger book holds exactly 100 pages.
 * Serial 1..100 => Book 1, Page 1..100
 * Serial 3401..3500 => Book 35, Page 1..100
 * Serial 3462 => Book 35, Page 62
 */
export function getBookInfo(serialNumber: number): BookInfo {
  const safeSerial = Number.isFinite(serialNumber) && serialNumber >= 1 ? Math.floor(serialNumber) : 1;
  const bookNumber = Math.floor((safeSerial - 1) / PAGES_PER_BOOK) + 1;
  const pageNumber = ((safeSerial - 1) % PAGES_PER_BOOK) + 1;
  const rangeStart = (bookNumber - 1) * PAGES_PER_BOOK + 1;
  const rangeEnd = bookNumber * PAGES_PER_BOOK;

  return {
    bookNumber,
    pageNumber,
    rangeStart,
    rangeEnd,
    label: `Book ${bookNumber} · Page ${pageNumber}`,
  };
}

export function getBookRange(bookNumber: number): { rangeStart: number; rangeEnd: number } {
  const safeBook = Number.isFinite(bookNumber) && bookNumber >= 1 ? Math.floor(bookNumber) : 1;
  return {
    rangeStart: (safeBook - 1) * PAGES_PER_BOOK + 1,
    rangeEnd: safeBook * PAGES_PER_BOOK,
  };
}

export function getNextSerialNumber(records: CustomerRecord[]): number {
  if (records.length === 0) {
    return DEFAULT_LATEST_SERIAL + 1;
  }
  const highest = records.reduce((max, rec) => (rec.serialNumber > max ? rec.serialNumber : max), 0);
  return Math.max(highest + 1, 1);
}

export function getHighestSerialNumber(records: CustomerRecord[]): number {
  if (records.length === 0) return DEFAULT_LATEST_SERIAL;
  return records.reduce((max, rec) => (rec.serialNumber > max ? rec.serialNumber : max), 0);
}

export function normalizeDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export function formatPhoneDisplay(phone: string): string {
  const digits = normalizeDigits(phone);
  if (digits.length === 10) {
    return `${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  return phone.trim();
}

export function toWhatsAppNumber(phone: string): string {
  const digits = normalizeDigits(phone);
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function parseMeasurementValue(raw: string): string {
  const cleaned = raw.trim().replace(/["”″]/g, '').replace(/\s+/g, ' ');
  if (!cleaned) return '';

  // Support simple tailoring fractions like "38 1/2" or "38 1/4" or "38 3/4"
  const mixedMatch = cleaned.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixedMatch) {
    const whole = Number(mixedMatch[1]);
    const num = Number(mixedMatch[2]);
    const den = Number(mixedMatch[3]);
    if (den > 0) {
      return Number((whole + num / den).toFixed(2)).toString();
    }
  }

  return cleaned;
}

export function searchRecords(
  records: CustomerRecord[],
  query: string,
  bookFilter: number | 'all' = 'all',
  statusFilter: OrderStatus | 'all' = 'all',
): CustomerRecord[] {
  const trimmed = query.trim().toLowerCase();
  const queryNoHash = trimmed.replace(/^#/, '').trim();
  const queryDigits = normalizeDigits(queryNoHash);

  return records
    .filter((record) => {
      if (bookFilter !== 'all') {
        const info = getBookInfo(record.serialNumber);
        if (info.bookNumber !== bookFilter) return false;
      }
      if (statusFilter !== 'all' && record.status !== statusFilter) {
        return false;
      }
      if (!trimmed) return true;

      const serialStr = String(record.serialNumber);
      const nameLower = record.name.toLowerCase();
      const phoneDigits = normalizeDigits(record.phone);
      const altPhoneDigits = normalizeDigits(record.alternatePhone || '');
      const notesLower = (record.notes || '').toLowerCase();
      const garmentLower = record.garmentType.toLowerCase();

      // Match name, garment, or notes
      if (nameLower.includes(trimmed) || garmentLower.includes(trimmed) || notesLower.includes(trimmed)) {
        return true;
      }
      // Match serial number (with or without leading '#')
      if (queryNoHash && serialStr.includes(queryNoHash)) {
        return true;
      }
      // Match phone number digits (ignores spaces, hyphens, +91 prefix)
      if (queryDigits.length >= 2 && (phoneDigits.includes(queryDigits) || altPhoneDigits.includes(queryDigits))) {
        return true;
      }
      return false;
    })
    .sort((a, b) => b.serialNumber - a.serialNumber);
}

export function summarizeBooks(records: CustomerRecord[]): BookSummary[] {
  const map = new Map<number, CustomerRecord[]>();
  for (const record of records) {
    const info = getBookInfo(record.serialNumber);
    const list = map.get(info.bookNumber) ?? [];
    list.push(record);
    map.set(info.bookNumber, list);
  }

  return Array.from(map.entries())
    .map(([bookNumber, items]) => {
      const { rangeStart, rangeEnd } = getBookRange(bookNumber);
      const serials = items.map((i) => i.serialNumber);
      const highestSerialInBook = Math.max(...serials);
      const lowestSerialInBook = Math.min(...serials);
      return {
        bookNumber,
        rangeStart,
        rangeEnd,
        entryCount: items.length,
        highestSerialInBook,
        lowestSerialInBook,
        fillPercent: Math.min(100, Math.round((items.length / PAGES_PER_BOOK) * 100)),
      };
    })
    .sort((a, b) => b.bookNumber - a.bookNumber);
}

export function validateRecordInput(
  input: { serialNumber: string | number; name: string; phone: string },
  existingRecords: CustomerRecord[],
  editingId?: string,
): ValidationResult {
  const errors: ValidationResult['errors'] = {};
  const serialNum = Number(input.serialNumber);

  if (!Number.isInteger(serialNum) || serialNum < 1) {
    errors.serialNumber = 'Enter a valid page serial number (1 or higher).';
  } else {
    const duplicate = existingRecords.find(
      (r) => r.serialNumber === serialNum && r.id !== editingId,
    );
    if (duplicate) {
      errors.serialNumber = `Serial #${serialNum} is already used by ${duplicate.name}.`;
    }
  }

  if (!input.name.trim()) {
    errors.name = 'Please enter the customer name.';
  }

  const phoneDigits = normalizeDigits(input.phone);
  if (phoneDigits.length < 7) {
    errors.phone = 'Enter a valid contact number (at least 7 digits).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function countFilledMeasurements(measurements: Measurements): number {
  return MEASUREMENT_FIELDS.filter((f) => Boolean(measurements[f.key]?.trim())).length;
}

export function matchGarmentType(raw?: string): GarmentType {
  if (!raw) return 'Suit / Salwar Kameez';
  const lower = raw.toLowerCase();
  if (lower.includes('blouse') || lower.includes('choli') && !lower.includes('lehenga')) return 'Blouse';
  if (lower.includes('lehenga') || lower.includes('ghagra')) return 'Lehenga / Choli';
  if (lower.includes('sharara') || lower.includes('gharara')) return 'Sharara / Gharara';
  if (lower.includes('anarkali') || lower.includes('gown') || lower.includes('frock')) return 'Anarkali / Gown';
  if (lower.includes('kurti') || lower.includes('pant') || lower.includes('plazo') || lower.includes('palazzo')) return 'Kurti & Pant';
  if (lower.includes('alter')) return 'Alteration';
  if (lower.includes('suit') || lower.includes('salwar') || lower.includes('kameez') || lower.includes('punjabi')) return 'Suit / Salwar Kameez';
  return 'Other';
}

function csvEscape(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function recordsToCsv(records: CustomerRecord[]): string {
  const headers = [
    'Serial Number',
    'Book',
    'Page',
    'Name',
    'Phone',
    'Garment Type',
    'Status',
    ...MEASUREMENT_FIELDS.map((f) => f.label),
    'Notes',
    'Updated At',
  ];

  const rows = [...records]
    .sort((a, b) => a.serialNumber - b.serialNumber)
    .map((r) => {
      const info = getBookInfo(r.serialNumber);
      return [
        r.serialNumber,
        info.bookNumber,
        info.pageNumber,
        r.name,
        r.phone,
        r.garmentType,
        r.status,
        ...MEASUREMENT_FIELDS.map((f) => r.measurements[f.key] ?? ''),
        r.notes ?? '',
        r.updatedAt,
      ]
        .map(csvEscape)
        .join(',');
    });

  return [headers.map(csvEscape).join(','), ...rows].join('\n');
}

export function normalizeImportedRecords(rawData: unknown): CustomerRecord[] {
  if (!Array.isArray(rawData)) {
    throw new Error('Backup file must contain a list of customer records.');
  }

  const validRecords: CustomerRecord[] = [];
  const seenSerials = new Set<number>();

  for (const item of rawData) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<CustomerRecord>;
    const serial = Number(rec.serialNumber);
    if (!Number.isInteger(serial) || serial < 1 || seenSerials.has(serial)) continue;
    if (typeof rec.name !== 'string' || !rec.name.trim()) continue;
    if (typeof rec.phone !== 'string' || !rec.phone.trim()) continue;

    seenSerials.add(serial);
    const measurements: Measurements = {};
    if (rec.measurements && typeof rec.measurements === 'object') {
      for (const field of MEASUREMENT_FIELDS) {
        const val = (rec.measurements as Record<string, unknown>)[field.key];
        if (typeof val === 'string' && val.trim()) {
          measurements[field.key] = val.trim();
        }
      }
    }

    const now = new Date().toISOString();
    const status = ORDER_STATUSES.includes(rec.status as OrderStatus)
      ? (rec.status as OrderStatus)
      : 'Saved';

    validRecords.push({
      id: typeof rec.id === 'string' && rec.id ? rec.id : `rec-${serial}-${Date.now()}`,
      serialNumber: serial,
      name: rec.name.trim(),
      phone: rec.phone.trim(),
      alternatePhone: typeof rec.alternatePhone === 'string' ? rec.alternatePhone.trim() : undefined,
      garmentType: GARMENT_TYPES.includes(rec.garmentType as GarmentType)
        ? (rec.garmentType as GarmentType)
        : matchGarmentType(rec.garmentType),
      status,
      measurements,
      notes: typeof rec.notes === 'string' ? rec.notes.trim() : undefined,
      createdAt: typeof rec.createdAt === 'string' ? rec.createdAt : now,
      updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : now,
    });
  }

  return validRecords.sort((a, b) => b.serialNumber - a.serialNumber);
}

export function buildGptHandoffPrompt(records: CustomerRecord[]): string {
  const latest = getHighestSerialNumber(records);
  const latestInfo = getBookInfo(latest);

  return `You are helping me extend my existing family business web app called "Amma's Naap".
Context:
- We run a family Indian women's attire & tailoring business.
- We maintain physical 100-page measurement register books numbered continuously from serial #1 onward.
- Currently around serial #${latest} (${latestInfo.label}) with ${records.length} digital records saved right now.
- Primary user is my mother on a mobile phone, so every screen MUST stay super simple, high-contrast, thumb-friendly (44-48px+ touch targets), with a fixed 4-tab bottom navigation bar.
- Storage constraint: NO login, NO database, local-only browser persistence using localStorage key "${STORAGE_KEY}".

Tech Stack & Architecture:
- Frontend: React 19 + TypeScript + Vite + Tailwind CSS v4 (mobile-first, expands cleanly to desktop).
- Fonts: Fraunces (display/brand), Plus Jakarta Sans (UI/body), IBM Plex Mono (tabular serials, phones, measurements).
- Colors: Soft cotton-sage mist canvas (#F6F9F7), crisp white surfaces (#FFFFFF), calm peacock teal-sage accent (#2E6F65), high-contrast ink (#1C2B27).
- Backend proxy: Express (server.ts) exposing POST /api/scan, which accepts a base64 image + mimeType and calls Gemini Vision (@google/genai Interactions API) to extract handwritten customer info and measurements as structured JSON to auto-fill the form.

Core Book Calculation Formula:
- PAGES_PER_BOOK = 100
- bookNumber = Math.floor((serialNumber - 1) / 100) + 1
- pageNumber = ((serialNumber - 1) % 100) + 1
- Example: serial #3462 => Book 35, Page 62.

Data Schema (TypeScript):
interface CustomerRecord {
  id: string;
  serialNumber: number; // Unique page tally number
  name: string;
  phone: string;
  alternatePhone?: string;
  garmentType: 'Suit / Salwar Kameez' | 'Kurti & Pant' | 'Blouse' | 'Lehenga / Choli' | 'Sharara / Gharara' | 'Anarkali / Gown' | 'Alteration' | 'Other';
  status: 'Saved' | 'Cutting' | 'Stitching' | 'Ready' | 'Delivered';
  measurements: {
    // Upper Body / Kurti / Kameez (inches)
    topLength?: string; chest?: string; upperChest?: string; waist?: string; hip?: string;
    shoulder?: string; armhole?: string; sleeveLength?: string; sleeveRound?: string;
    frontNeck?: string; backNeck?: string; slitLength?: string;
    // Lower Body / Salwar / Pant (inches)
    bottomLength?: string; bottomWaist?: string; thigh?: string; knee?: string; ankle?: string;
    // Blouse / Choli (inches)
    blouseLength?: string; apexPoint?: string; blouseWaist?: string;
  };
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

Key File Structure:
- src/types/ledger.ts (Data interfaces & types)
- src/utils/ledgerMath.ts (Pure book math, multi-field search across name/phone/serial, validation, CSV/JSON export & import)
- src/utils/ledgerMath.test.ts (node:test unit tests)
- src/hooks/useLedgerStore.ts (localStorage CRUD state hook)
- src/components/TopBar.tsx & BottomNav.tsx (Navigation chrome)
- src/components/RecordsView.tsx (Search by name/phone/serial #, filter by book/status)
- src/components/RecordDetailSheet.tsx (Full sheet with Call/WhatsApp buttons, edit/delete)
- src/components/EntryFormView.tsx (Manual add/edit form + scan pre-fill banner)
- src/components/CameraScanView.tsx (Live MediaDevices camera viewfinder, native camera/gallery fallback, auto-parse via POST /api/scan, plus offline text paste parser)
- src/utils/measurementParser.ts (Offline regex parser for copied OCR text & Hinglish abbreviations)
- src/components/BooksView.tsx (100-page interactive book grid, JSON/CSV backup & restore, GPT Handoff)

Existing Features Already Working:
1. Search by ANY one of customer name, phone digits (ignores spaces/+91), or serial number (#3462 or 3462).
2. Add, edit, and delete records with automatic next serial suggestion and duplicate serial blocking.
3. Live rear-camera viewfinder (getUserMedia) + native photo/gallery capture with automatic parsing via /api/scan and offline text parsing to pre-fill the form.
4. Interactive 100-page book grid per book (tap filled page to view, empty page to create).
5. One-tap Call & WhatsApp buttons on each customer record.
6. Local JSON backup/restore and Excel-ready CSV export.

When helping me add new features:
- Always preserve the existing localStorage key and CustomerRecord schema (add optional fields only so existing backups keep working).
- Keep the UI dead-simple for my mother on mobile.
- Give me complete, drop-in TypeScript React code matching Tailwind v4 and the existing palette.`;
}
