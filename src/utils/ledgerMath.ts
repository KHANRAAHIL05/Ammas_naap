import type {
  CustomerRecord,
  GarmentType,
  Measurements,
  OrderStatus,
  ValidationResult,
} from '../types/ledger';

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

export const GROUPS = ['Shirt', 'Salwar', 'Plazo', 'Earlier measurements'] as const;
export interface MeasurementFieldMeta {
  key: keyof Measurements;
  label: string;
  group: typeof GROUPS[number];
}

export const MEASUREMENT_FIELDS: MeasurementFieldMeta[] = [
  { key: 'topLength', label: 'Shirt length', group: 'Shirt' },
  { key: 'chest', label: 'Chest', group: 'Shirt' },
  { key: 'waist', label: 'Waist', group: 'Shirt' },
  { key: 'hip', label: 'Hip', group: 'Shirt' },
  { key: 'ghera', label: 'Ghera', group: 'Shirt' },
  { key: 'slitLength', label: 'Slits (Chaak)', group: 'Shirt' },
  { key: 'shoulder', label: 'Teera', group: 'Shirt' },
  { key: 'frontNeck', label: 'Neck (Front)', group: 'Shirt' },
  { key: 'backNeck', label: 'Neck (Back)', group: 'Shirt' },
  { key: 'sleeveLength', label: 'Sleeves', group: 'Shirt' },
  { key: 'sleeveRound', label: 'Sleeves (Moohri)', group: 'Shirt' },
  { key: 'plates', label: 'Plates', group: 'Shirt' },
  { key: 'zipper', label: 'Zipper', group: 'Shirt' },
  { key: 'dupattaLength', label: 'Dupatta length', group: 'Shirt' },
  { key: 'salwarLength', label: 'Salwar length', group: 'Salwar' },
  { key: 'salwarBelt', label: 'Belt', group: 'Salwar' },
  { key: 'salwarPahunchaLength', label: 'Pahuncha Length', group: 'Salwar' },
  { key: 'salwarPahunchaWidth', label: 'Pahuncha Width', group: 'Salwar' },
  { key: 'salwarThighs', label: 'Thighs', group: 'Salwar' },
  { key: 'salwarLehnga', label: 'Lehnga', group: 'Salwar' },
  { key: 'salwarBlouse', label: 'Blouse', group: 'Salwar' },
  { key: 'plazoLength', label: 'Plazo length', group: 'Plazo' },
  { key: 'plazoBelt', label: 'Belt', group: 'Plazo' },
  { key: 'plazoPahunchaLength', label: 'Pahuncha Length', group: 'Plazo' },
  { key: 'plazoPahunchaWidth', label: 'Pahuncha Width', group: 'Plazo' },
  { key: 'plazoThighs', label: 'Thighs', group: 'Plazo' },
  { key: 'plazoLehnga', label: 'Lehnga', group: 'Plazo' },
  { key: 'plazoBlouse', label: 'Blouse', group: 'Plazo' },
  { key: 'upperChest', label: 'Upper Chest', group: 'Earlier measurements' },
  { key: 'armhole', label: 'Armhole', group: 'Earlier measurements' },
  { key: 'bottomLength', label: 'Bottom length', group: 'Earlier measurements' },
  { key: 'bottomWaist', label: 'Bottom waist', group: 'Earlier measurements' },
  { key: 'thigh', label: 'Thigh', group: 'Earlier measurements' },
  { key: 'knee', label: 'Knee', group: 'Earlier measurements' },
  { key: 'ankle', label: 'Ankle', group: 'Earlier measurements' },
  { key: 'blouseLength', label: 'Blouse length', group: 'Earlier measurements' },
  { key: 'apexPoint', label: 'Apex Point', group: 'Earlier measurements' },
  { key: 'blouseWaist', label: 'Blouse waist', group: 'Earlier measurements' },
];

export function fullLabel(field: MeasurementFieldMeta) {
  return ['Salwar','Plazo'].includes(field.group) && !field.label.startsWith(field.group)
    ? field.group + ' ' + field.label : field.label;
}

export function hasDetails(r: Partial<CustomerRecord>) {
  return r.garmentCount != null || [r.acceptedOn, r.deliveryOn, r.name, r.phone, r.alternatePhone, r.notes, ...MEASUREMENT_FIELDS.map(f=>r.measurements?.[f.key])]
    .some(value=>typeof value === 'string' && value.trim() !== '');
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
  statusFilter: OrderStatus | 'all' = 'all',
): CustomerRecord[] {
  const trimmed = query.trim().toLowerCase();
  const queryNoHash = trimmed.replace(/^#/, '').trim();
  const queryDigits = normalizeDigits(queryNoHash);

  return records
    .filter((record) => {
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

export function validateRecordInput(
  input: { serialNumber: string | number; name: string; phone: string },
  existingRecords: CustomerRecord[],
  editingId?: string,
): ValidationResult {
  const errors: ValidationResult['errors'] = {};
  const serialNum = Number(input.serialNumber);

  if (!Number.isInteger(serialNum) || serialNum < 1) {
    errors.serialNumber = 'Enter a valid serial number (1 or higher).';
  } else {
    const duplicate = existingRecords.find(
      (r) => r.serialNumber === serialNum && r.id !== editingId,
    );
    if (duplicate) {
      errors.serialNumber = `Serial #${serialNum} is already used by ${duplicate.name}.`;
    }
  }



  const phoneDigits = normalizeDigits(input.phone);
  if (input.phone.trim() && phoneDigits.length < 7) {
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
    'Name',
    'Phone',
    'Alternate phone',
    'Garment Type',
    'Status',
    ...MEASUREMENT_FIELDS.map(fullLabel),
    'Notes',
    'Garments', 'Accepted', 'Delivery', 'Delivery time (IST)', 'Updated At',
  ];

  const rows = [...records]
    .sort((a, b) => a.serialNumber - b.serialNumber)
    .map((r) => {
      return [
        r.serialNumber,
        r.name,
        r.phone,
        r.alternatePhone,
        r.garmentType,
        r.status,
        ...MEASUREMENT_FIELDS.map((f) => r.measurements[f.key] ?? ''),
        r.notes ?? '',
        r.garmentCount ?? '', r.acceptedOn ?? '', r.deliveryOn ?? '', r.deliveryTime ?? '', r.updatedAt,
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
    if (!hasDetails(rec)) continue;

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
      name: typeof rec.name === 'string' ? rec.name.trim() : '',
      phone: typeof rec.phone === 'string' ? rec.phone.trim() : '',
      alternatePhone: typeof rec.alternatePhone === 'string' ? rec.alternatePhone.trim() : undefined,
      garmentType: GARMENT_TYPES.includes(rec.garmentType as GarmentType)
        ? (rec.garmentType as GarmentType)
        : rec.garmentType ? matchGarmentType(rec.garmentType) : '',
      status,
      measurements,
      ...(rec.garmentCount != null && {garmentCount:rec.garmentCount}),
      ...(rec.acceptedOn && {acceptedOn:rec.acceptedOn}),
      ...(rec.deliveryOn && {deliveryOn:rec.deliveryOn}),
      ...(rec.deliveryTime && {deliveryTime:rec.deliveryTime}),
      notes: typeof rec.notes === 'string' ? rec.notes.trim() : undefined,
      createdAt: typeof rec.createdAt === 'string' ? rec.createdAt : now,
      updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : now,
    });
  }

  return validRecords.sort((a, b) => b.serialNumber - a.serialNumber);
}

export function buildGptHandoffPrompt(records: CustomerRecord[]): string {
  const latest = getHighestSerialNumber(records);

  return `You are helping me extend my existing family business web app called "Amma's Naap".
Context:
- We run a family Indian women's attire & tailoring business.
- Each customer entry has a unique positive serial number.
- Currently around serial #${latest} with ${records.length} digital records saved right now.
- Primary user is my mother on a mobile phone, so every screen MUST stay super simple, high-contrast, thumb-friendly (44-48px+ touch targets), with a fixed 4-tab bottom navigation bar.
- Storage constraint: Express with Supabase, legacy browser records at "${STORAGE_KEY}".

Tech Stack & Architecture:
- Frontend: React 19 + TypeScript + Vite + Tailwind CSS v4 (mobile-first, expands cleanly to desktop).
- Fonts: Fraunces (display/brand), Plus Jakarta Sans (UI/body), IBM Plex Mono (tabular serials, phones, measurements).
- Colors: Soft cotton-sage mist canvas (#F6F9F7), crisp white surfaces (#FFFFFF), calm peacock teal-sage accent (#2E6F65), high-contrast ink (#1C2B27).
- Backend proxy: Express (server.ts) exposing POST /api/scan, which accepts a base64 image + mimeType and calls Gemini Vision (@google/genai Interactions API) to extract handwritten customer info and measurements as structured JSON to auto-fill the form.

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
    ${MEASUREMENT_FIELDS.map(f=>f.key+'?: string;').join(' ')}
  };
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

Key File Structure:
- src/types/ledger.ts (Data interfaces & types)
- src/utils/ledgerMath.ts (Serial numbering, multi-field search across name/phone/serial, validation, CSV/JSON export & import)
- src/utils/ledgerMath.test.ts (node:test unit tests)
- src/hooks/useLedgerStore.ts (Supabase-backed CRUD state hook)
- src/components/TopBar.tsx & BottomNav.tsx (Navigation chrome)
- src/components/RecordsView.tsx (Search by name/phone/serial #, filter by status)
- src/components/RecordDetailSheet.tsx (Full sheet with Call/WhatsApp buttons, edit/delete)
- src/components/EntryFormView.tsx (Manual add/edit form + scan pre-fill banner)
- src/components/CameraScanView.tsx (Live MediaDevices camera viewfinder, native camera/gallery fallback, auto-parse via POST /api/scan, plus offline text paste parser)
- src/utils/measurementParser.ts (Offline regex parser for copied OCR text & Hinglish abbreviations)
- src/components/SettingsView.tsx (JSON/CSV backup & restore, GPT Handoff)

Existing Features Already Working:
1. Search by ANY one of customer name, phone digits (ignores spaces/+91), or serial number (#3462 or 3462).
2. Add, edit, and delete records with automatic next serial suggestion and duplicate serial blocking.
3. Live rear-camera viewfinder (getUserMedia) + native photo/gallery capture with automatic parsing via /api/scan and offline text parsing to pre-fill the form.
4. Settings with themes and backup tools.
5. One-tap Call & WhatsApp buttons on each customer record.
6. Local JSON backup/restore and Excel-ready CSV export.

When helping me add new features:
- Always preserve the existing localStorage key and CustomerRecord schema (add optional fields only so existing backups keep working).
- Keep the UI dead-simple for my mother on mobile.
- Give me complete, drop-in TypeScript React code matching Tailwind v4 and the existing palette.`;
}
