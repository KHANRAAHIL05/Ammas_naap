export type AppTab = 'records' | 'new' | 'scan' | 'books';

export type GarmentType =
  | 'Suit / Salwar Kameez'
  | 'Kurti & Pant'
  | 'Blouse'
  | 'Lehenga / Choli'
  | 'Sharara / Gharara'
  | 'Anarkali / Gown'
  | 'Alteration'
  | 'Other';

export type OrderStatus = 'Saved' | 'Cutting' | 'Stitching' | 'Ready' | 'Delivered';

export interface Measurements {
  // Upper body / Kurti / Kameez
  topLength?: string;
  chest?: string;
  upperChest?: string;
  waist?: string;
  hip?: string;
  shoulder?: string;
  armhole?: string;
  sleeveLength?: string;
  sleeveRound?: string;
  frontNeck?: string;
  backNeck?: string;
  slitLength?: string;

  // Lower body / Salwar / Pant / Lehenga
  bottomLength?: string;
  bottomWaist?: string;
  thigh?: string;
  knee?: string;
  ankle?: string;

  // Blouse / Choli specific
  blouseLength?: string;
  apexPoint?: string;
  blouseWaist?: string;
}

export interface CustomerRecord {
  id: string;
  serialNumber: number;
  name: string;
  phone: string;
  garmentType: GarmentType;
  status: OrderStatus;
  measurements: Measurements;
  notes?: string;
  alternatePhone?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BookInfo {
  bookNumber: number;
  pageNumber: number;
  rangeStart: number;
  rangeEnd: number;
  label: string;
}

export interface BookSummary {
  bookNumber: number;
  rangeStart: number;
  rangeEnd: number;
  entryCount: number;
  highestSerialInBook: number;
  lowestSerialInBook: number;
  fillPercent: number;
}

export interface ScanExtractedData {
  serialNumber?: number | null;
  name?: string;
  phone?: string;
  garmentType?: string;
  notes?: string;
  measurements: Partial<Record<keyof Measurements, string>>;
  confidenceNote?: string;
  rawText?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: Partial<Record<'serialNumber' | 'name' | 'phone', string>>;
}
