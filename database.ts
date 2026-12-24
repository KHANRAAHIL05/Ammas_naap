import { createHmac, randomUUID } from 'node:crypto';
import type { Express } from 'express';
import { MEASUREMENT_FIELDS, normalizeImportedRecords, validateRecordInput } from './src/utils/ledgerMath';
import type { CustomerRecord } from './src/types/ledger';

type Row = Record<string, string | number | null>;
const column = (key: string) => key.replace(/[A-Z]/g, c => '_' + c.toLowerCase());
class Failure extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function toRow(input: CustomerRecord, importing = false): Row {
  const invalid = new Failure(400, 'Check the serial, name, phone and measurements.');
  if (!input || typeof input.name !== 'string' || typeof input.phone !== 'string' ||
      !validateRecordInput(input, []).valid || Number(input.serialNumber) > 2147483647) throw invalid;
  const [r] = normalizeImportedRecords([input]);
  const row: Row = {
    serial_number: r.serialNumber, name: r.name, phone: r.phone,
    alternate_phone: r.alternatePhone || null, garment_type: r.garmentType,
    status: r.status, notes: r.notes || null,
  };
  for (const {key} of MEASUREMENT_FIELDS) {
    const value = input.measurements?.[key];
    if (value != null && typeof value !== 'string') throw invalid;
    row[column(key)] = r.measurements[key] || null;
  }
  if (importing) Object.assign(row, {id: r.id, created_at: r.createdAt, updated_at: r.updatedAt});
  for (const value of Object.values(row)) {
    if (typeof value === 'string' && /data:\s*image|;base64,|[a-z0-9+/]{240}/i.test(value))
      throw new Failure(400, 'Only text records can be saved. Remove embedded images.');
  }
  return row;
}

export function fromRow(row: Row): CustomerRecord {
  const measurements: CustomerRecord['measurements'] = {};
  for (const {key} of MEASUREMENT_FIELDS) {
    const value = row[column(key)];
    if (typeof value === 'string' && value) measurements[key] = value;
  }
  return {
    id: String(row.id), serialNumber: Number(row.serial_number), name: String(row.name),
    phone: String(row.phone), alternatePhone: String(row.alternate_phone || ''),
    status: row.status as CustomerRecord['status'], garmentType: row.garment_type as CustomerRecord['garmentType'],
    measurements, notes: String(row.notes || ''), createdAt: String(row.created_at), updatedAt: String(row.updated_at),
  };
}

async function db(path: string, method = 'GET', body?: unknown): Promise<Row[]> {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/$/, '');
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) || !key)
    throw new Failure(503, 'Check SUPABASE_URL and SUPABASE_SECRET_KEY in .env and restart.');
  const response = await fetch(url + '/rest/v1/' + path, {
    method, redirect: 'error', signal: AbortSignal.timeout(20000),
    headers: {apikey:key, 'Content-Type':'application/json', Prefer:'return=representation'},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 409) throw new Failure(409, 'Duplicate serial or newer records. Refresh before retrying.');
  if (response.status === 400) throw new Failure(400, 'Check field lengths and backup format.');
  if (!response.ok) throw new Failure(502, 'Database request failed (' + response.status + '). Check server settings.');
  return response.status === 204 ? [] : await response.json();
}

export function installLedger(app: Express) {
  const production = process.env.NODE_ENV === 'production';
  const code = process.env.LEDGER_DEVICE_KEY?.trim();
  const origin = process.env.APP_URL?.replace(/\/$/, '');
  const token = code && createHmac('sha256', code).update('silai-device-v1').digest('hex');
  app.use('/api', (req,res,next) => {
    res.set('Cache-Control','no-store');
    const host = req.headers.host || '';
    const allowed = production ? origin === 'https://' + host && code && code.length >= 32
      : /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) && req.socket.remoteAddress === '127.0.0.1';
    if (!allowed || (req.headers.origin && req.headers.origin !== (production ? 'https://' : 'http://') + host)
      || (req.headers['sec-fetch-site'] && !['same-origin','none'].includes(String(req.headers['sec-fetch-site']))))
      return res.status(403).json({error:'Use localhost in development or configure HTTPS and a device key.'});
    if (req.path === '/pair' && req.method === 'POST' && production && req.body?.code === code) {
      res.cookie('__Host-silai', token, {secure:true, httpOnly:true, sameSite:'strict', path:'/', maxAge: 90*86400000});
      return res.json({ok:true});
    }
    if (production && !req.headers.cookie?.split(/;\s*/).includes('__Host-silai=' + token))
      return res.status(401).json({error:'Authorize this device with the private device key.'});
    next();
  });

  app.post('/api/ledger', async (req,res) => {
    try {
      if (!req.is('application/json')) throw new Failure(415,'JSON required.');
      const {action, record, id, updatedAt, items, expected} = req.body || {};
      if (action === 'list') {
        const records: CustomerRecord[] = [];
        let before = 2147483648;
        for (;;) {
          const rows = await db('customer_records?order=serial_number.desc&limit=500' +
            (records.length ? '&serial_number=lt.' + before : ''));
          if (!rows.length) break;
          records.push(...rows.map(fromRow));
          const last = records[records.length-1].serialNumber;
          if (!(last < before)) throw new Failure(502,'Invalid page of records.');
          before = last;
        }
        return res.json(records);
      }
      if (action === 'restore') {
        if (!Array.isArray(items) || !expected || typeof expected !== 'object') throw new Failure(400,'Invalid backup.');
        await db('rpc/silai_restore_v1','POST',{items:items.map(item=>toRow(item,true)),expected});
        return res.json({ok:true});
      }
      let rows: Row[];
      if (action === 'add') {
        rows = await db('customer_records','POST',{...toRow(record),id:randomUUID()});
      } else if (['edit','delete'].includes(action) && typeof id === 'string' && id && typeof updatedAt === 'string' && updatedAt) {
        const path = 'customer_records?' + new URLSearchParams({id:'eq.'+id,updated_at:'eq.'+updatedAt});
        rows = action === 'edit' ? await db(path,'PATCH',toRow(record)) : await db(path,'DELETE');
      } else throw new Failure(400,'Invalid operation.');
      if (rows.length !== 1) throw new Failure(409,'This record changed. Refresh and try again.');
      return res.json(fromRow(rows[0]));
    } catch (e) {
      if (e instanceof Failure) return res.status(e.status).json({error:e.message});
      res.status(502).json({error:'Database unavailable. Refresh to check before retrying.'});
    }
  });
}
