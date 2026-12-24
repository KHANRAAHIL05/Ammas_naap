import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getNextSerialNumber,
  searchRecords,
  validateRecordInput,
  parseMeasurementValue,
  formatPhoneDisplay,
  recordsToCsv,
  normalizeImportedRecords,
} from './ledgerMath';
import type { CustomerRecord } from '../types/ledger';

const sampleRecords: CustomerRecord[] = [
  {
    id: '1',
    serialNumber: 3399,
    name: 'Kavita Sharma',
    phone: '98201 44510',
    garmentType: 'Blouse',
    status: 'Delivered',
    measurements: { blouseLength: '14.5', chest: '36' },
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: '2',
    serialNumber: 3461,
    name: 'Meena Patel',
    phone: '+91 98112-77890',
    garmentType: 'Suit / Salwar Kameez',
    status: 'Stitching',
    measurements: { topLength: '43', chest: '39.5', waist: '34' },
    notes: 'Round neck front',
    createdAt: '2026-12-20T10:00:00.000Z',
    updatedAt: '2026-12-20T10:00:00.000Z',
  },
  {
    id: '3',
    serialNumber: 3462,
    name: 'Rekha Joshi',
    phone: '9765432109',
    garmentType: 'Lehenga / Choli',
    status: 'Ready',
    measurements: { bottomLength: '41', waist: '31' },
    createdAt: '2026-12-22T10:00:00.000Z',
    updatedAt: '2026-12-22T10:00:00.000Z',
  },
];

test('getNextSerialNumber returns highest serial + 1', () => {
  assert.equal(getNextSerialNumber(sampleRecords), 3463);
  assert.equal(getNextSerialNumber([]), 3463);
});

test('searchRecords finds by name, phone (normalized), or serial number', () => {
  assert.equal(searchRecords(sampleRecords, 'meena').length, 1);
  assert.equal(searchRecords(sampleRecords, 'meena')[0].serialNumber, 3461);

  assert.equal(searchRecords(sampleRecords, '44510').length, 1);
  assert.equal(searchRecords(sampleRecords, '44510')[0].name, 'Kavita Sharma');

  assert.equal(searchRecords(sampleRecords, '9811277890').length, 1);
  assert.equal(searchRecords(sampleRecords, '9811277890')[0].serialNumber, 3461);

  assert.equal(searchRecords(sampleRecords, '#3462').length, 1);
  assert.equal(searchRecords(sampleRecords, '#3462')[0].name, 'Rekha Joshi');

  assert.equal(searchRecords(sampleRecords, '3462').length, 1);
  assert.equal(searchRecords(sampleRecords, 'notfound').length, 0);
});

test('validateRecordInput allows missing details and prevents duplicates', () => {
  const dup = validateRecordInput({ serialNumber: 3462, name: 'Test', phone: '9876543210' }, sampleRecords);
  assert.equal(dup.valid, false);
  assert.ok(dup.errors.serialNumber?.includes('Rekha Joshi'));

  const editSelf = validateRecordInput(
    { serialNumber: 3462, name: 'Rekha Joshi', phone: '9765432109' },
    sampleRecords,
    '3',
  );
  assert.equal(editSelf.valid, true);

  const missing = validateRecordInput({ serialNumber: 3463, name: '  ', phone: '12' }, sampleRecords);
  assert.equal(missing.valid, false);
  assert.equal(missing.errors.name, undefined);
  assert.ok(missing.errors.phone);
});

test('parseMeasurementValue normalizes quotes and fractions', () => {
  assert.equal(parseMeasurementValue('38 1/2"'), '38.5');
  assert.equal(parseMeasurementValue(' 36 1/4 '), '36.25');
  assert.equal(parseMeasurementValue('42"'), '42');
  assert.equal(parseMeasurementValue(''), '');
});

test('formatPhoneDisplay formats Indian 10-digit numbers cleanly', () => {
  assert.equal(formatPhoneDisplay('9765432109'), '97654 32109');
  assert.equal(formatPhoneDisplay('+919765432109'), '+91 97654 32109');
});

test('recordsToCsv and normalizeImportedRecords round-trip cleanly', () => {
  const csv = recordsToCsv(sampleRecords);
  assert.ok(csv.includes('Serial Number,Name'));
  assert.ok(csv.includes('3462,Rekha Joshi'));

  const imported = normalizeImportedRecords([
    ...sampleRecords,
    { serialNumber: 3462, name: 'Duplicate', phone: '1234567890' },
    { bad: true },
  ]);
  assert.equal(imported.length, 3);
  assert.equal(imported[0].serialNumber, 3462);
});

test('Serial numbers continue without resetting after 3500', () => {
  assert.equal(getNextSerialNumber([{ ...sampleRecords[0], serialNumber: 3500 }]), 3501);
  assert.deepEqual(searchRecords(sampleRecords, '#3462').map(r => r.serialNumber), [3462]);
});
