import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMeasurementText } from './measurementParser';

test('parseMeasurementText parses English and Hinglish suit notes accurately', () => {
  const sample = `#3463
Sunita Verma
98201 44510
Suit
L 43, Ch 38 1/2", W 33, H 41
Teera 14.5, Mudda 16.5
Baju 17/11
Gala 6.5/8
Chak 21
Salwar 38.5, Belt 34, Mori 13`;

  const parsed = parseMeasurementText(sample);
  assert.equal(parsed.serialNumber, 3463);
  assert.equal(parsed.name, 'Sunita Verma');
  assert.equal(parsed.phone, '98201 44510');
  assert.equal(parsed.garmentType, 'Suit / Salwar Kameez');
  assert.equal(parsed.measurements.topLength, '43');
  assert.equal(parsed.measurements.chest, '38.5');
  assert.equal(parsed.measurements.waist, '33');
  assert.equal(parsed.measurements.hip, '41');
  assert.equal(parsed.measurements.shoulder, '14.5');
  assert.equal(parsed.measurements.armhole, '16.5');
  assert.equal(parsed.measurements.sleeveLength, '17');
  assert.equal(parsed.measurements.sleeveRound, '11');
  assert.equal(parsed.measurements.frontNeck, '6.5');
  assert.equal(parsed.measurements.backNeck, '8');
  assert.equal(parsed.measurements.slitLength, '21');
  assert.equal(parsed.measurements.bottomLength, '38.5');
  assert.equal(parsed.measurements.bottomWaist, '34');
  assert.equal(parsed.measurements.ankle, '13');
});

test('parseMeasurementText maps blouse length and waist when garment is Blouse', () => {
  const parsed = parseMeasurementText('Name: Asha Kulkarni\nBlouse\nL 14.5 Ch 36 W 31 Apex 10');
  assert.equal(parsed.name, 'Asha Kulkarni');
  assert.equal(parsed.garmentType, 'Blouse');
  assert.equal(parsed.measurements.blouseLength, '14.5');
  assert.equal(parsed.measurements.chest, '36');
  assert.equal(parsed.measurements.blouseWaist, '31');
  assert.equal(parsed.measurements.apexPoint, '10');
});

test('register sections keep independent sizes',()=>{
  const {measurements:m}=parseMeasurementText('Shirt\nGhera 55\nZipper Side\nSalwar\nSalwar length 40\nBelt 34\nPahuncha Width 9\nPalazo\nPlazo length 39\nBelt 33\nPahuncha Width 12');
  assert.deepEqual(m,{ghera:'55',zipper:'Side',salwarLength:'40',salwarBelt:'34',salwarPahunchaWidth:'9',plazoLength:'39',plazoBelt:'33',plazoPahunchaWidth:'12'});
});
