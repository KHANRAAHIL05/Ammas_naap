export type AppTab = 'password' | 'finance' | 'leave' | 'directory' | 'calendar' | 'employees' | 'more' | 'records' | 'orders' | 'new' | 'scan' | 'settings' | 'contacts';

export type GarmentType =
  | ''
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
  ghera?: string;
  plates?: string;
  zipper?: string;
  dupattaLength?: string;
  salwarLength?: string;
  salwarBelt?: string;
  salwarPahunchaLength?: string;
  salwarPahunchaWidth?: string;
  salwarThighs?: string;
  salwarLehnga?: string;
  salwarBlouse?: string;
  plazoLength?: string;
  plazoBelt?: string;
  plazoPahunchaLength?: string;
  plazoPahunchaWidth?: string;
  plazoThighs?: string;
  plazoLehnga?: string;
  plazoBlouse?: string;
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
  garmentCount?: number;
  acceptedOn?: string;
  deliveryOn?: string;
  deliveryTime?: string;
  notes?: string;
  alternatePhone?: string;
  createdAt: string;
  updatedAt: string;
}


export interface ScanExtractedData {
  alternatePhone?: string;
  garmentCount?: number;
  acceptedOn?: string;
  deliveryOn?: string;
  deliveryTime?: string;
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
