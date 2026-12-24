import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getBookInfo,
  getNextSerialNumber,
  searchRecords,
  summarizeBooks,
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

test('getBookInfo computes 100-page books accurately across boundaries', () => {
  assert.deepEqual(getBookInfo(1), {
    bookNumber: 1,
    pageNumber: 1,
    rangeStart: 1,
    rangeEnd: 100,
    label: 'Book 1 · Page 1',
  });
  assert.deepEqual(getBookInfo(100), {
    bookNumber: 1,
    pageNumber: 100,
    rangeStart: 1,
    rangeEnd: 100,
    label: 'Book 1 · Page 100',
  });
  assert.deepEqual(getBookInfo(101), {
    bookNumber: 2,
    pageNumber: 1,
    rangeStart: 101,
    rangeEnd: 200,
    label: 'Book 2 · Page 1',
  });
  assert.deepEqual(getBookInfo(3400), {
    bookNumber: 34,
    pageNumber: 100,
    rangeStart: 3301,
    rangeEnd: 3400,
    label: 'Book 34 · Page 100',
  });
  assert.deepEqual(getBookInfo(3462), {
    bookNumber: 35,
    pageNumber: 62,
    rangeStart: 3401,
    rangeEnd: 3500,
    label: 'Book 35 · Page 62',
  });
});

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

test('summarizeBooks groups entries by 100-page book', () => {
  const summary = summarizeBooks(sampleRecords);
  assert.equal(summary.length, 2);
  assert.equal(summary[0].bookNumber, 35);
  assert.equal(summary[0].entryCount, 2);
  assert.equal(summary[0].highestSerialInBook, 3462);
  assert.equal(summary[1].bookNumber, 34);
  assert.equal(summary[1].entryCount, 1);
});

test('validateRecordInput enforces required fields and prevents duplicates', () => {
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
  assert.ok(missing.errors.name);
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
  assert.ok(csv.includes('Serial Number,Book,Page,Name'));
  assert.ok(csv.includes('3462,35,62,Rekha Joshi'));

  const imported = normalizeImportedRecords([
    ...sampleRecords,
    { serialNumber: 3462, name: 'Duplicate', phone: '1234567890' },
    { bad: true },
  ]);
  assert.equal(imported.length, 3);
  assert.equal(imported[0].serialNumber, 3462);
});
