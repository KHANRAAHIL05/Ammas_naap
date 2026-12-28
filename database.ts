import {receipt} from './src/utils/receipt.js';
import {validDay,validRates,validEntries,uuid,type Entry} from './src/utils/finance.js';
import {validCommand,leave,type Employee} from './src/utils/employees.js';
import { indiaDay, orderError } from './src/utils/delivery.js';
import { authUrl, publishableKey } from './src/authConfig.js';
import { randomUUID } from 'node:crypto';
import type { Express } from 'express';
import { hasDetails, MEASUREMENT_FIELDS, normalizeImportedRecords, validateRecordInput } from './src/utils/ledgerMath.js';
import type { CustomerRecord } from './src/types/ledger';

type Row = Record<string, string | number | null>;
const column = (key: string) => key.replace(/[A-Z]/g, c => '_' + c.toLowerCase());
class Failure extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function toRow(input: CustomerRecord, importing = false): Row {
  const invalid = new Failure(400, 'Check the serial, name, phone and measurements.');
  if (!input || !hasDetails(input)) throw new Failure(400, 'Enter at least one detail to save.');
  const issue = orderError(input);
  if (issue) throw new Failure(400,issue);
  input = {...input, name:input.name ?? '', phone:input.phone ?? ''};
  if (typeof input.name !== 'string' || typeof input.phone !== 'string' ||
      !validateRecordInput(input, []).valid || Number(input.serialNumber) > 2147483647) throw invalid;
  const [r] = normalizeImportedRecords([input]);
  const row: Row = {
    serial_number: r.serialNumber, name: r.name || null, phone: r.phone || null,
    alternate_phone: r.alternatePhone || null, garment_type: r.garmentType || null,
    garment_count:r.garmentCount ?? null, accepted_on:r.acceptedOn ?? null, delivery_on:r.deliveryOn ?? null,
    delivery_time:r.deliveryTime ?? null,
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
    id: String(row.id), serialNumber: Number(row.serial_number), name: String(row.name ?? ''),
    phone: String(row.phone ?? ''), alternatePhone: String(row.alternate_phone || ''),
    status: row.status as CustomerRecord['status'], garmentType: (row.garment_type || '') as CustomerRecord['garmentType'],
    ...(row.garment_count && {garmentCount:Number(row.garment_count)}),
    ...(row.accepted_on && {acceptedOn:String(row.accepted_on)}),
    ...(row.delivery_on && {deliveryOn:String(row.delivery_on)}),
    ...(row.delivery_time && {deliveryTime:String(row.delivery_time)}),
    measurements, notes: String(row.notes || ''), createdAt: String(row.created_at), updatedAt: String(row.updated_at),
  };
}

function databaseKey() {
  return process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
}

async function scopedDb(actor:string,path: string, method = 'GET', body?: unknown, page?:{total?:number},merge=false): Promise<Row[]> {
  if(!uuid(actor))throw new Failure(401,'Please sign in again.');
  if(path.startsWith('rpc/')){
    body={...body as object,actor};
  }else if(method==='POST'){
    const own=(row:object)=>({...row,owner_id:actor});
    body=Array.isArray(body)?body.map(own):own(body as object);
  }else{
    path+=(path.includes('?')?'&':'?')+'owner_id=eq.'+actor;
  }
  const url = (process.env.SUPABASE_URL || authUrl).trim().replace(/\/$/, '');
  const key = databaseKey();
  if (!url || !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) || !key)
    throw new Failure(503, 'Check SUPABASE_URL and SUPABASE_SECRET_KEY in .env and restart.');
  const response = await fetch(url + '/rest/v1/' + path, {
    method, redirect: 'error', signal: AbortSignal.timeout(20000),
    headers: {apikey:key, ...(key.startsWith('eyJ') ? {Authorization:'Bearer '+key} : {}), 'Content-Type':'application/json', Prefer:merge?'resolution=merge-duplicates,return=representation':page?'count=exact':'return=representation'},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 409) throw new Failure(409, 'Duplicate serial or newer records. Refresh before retrying.');
  if (response.status === 400) throw new Failure(400, 'Check field lengths and backup format.');
  if (!response.ok) throw new Failure(502, 'Database request failed (' + response.status + '). Check server settings.');
  if(page){
    const total=response.headers.get('content-range')?.split('/')[1];
    if(total && /^\d+$/.test(total))page.total=Number(total);
  }
  return response.status === 204 ? [] : await response.json();
}

export function installLedger(app: Express) {
  const production = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
  const origin = process.env.VERCEL === '1' ? 'https://ammas-naap.vercel.app' : process.env.APP_URL?.trim().replace(/\/$/, '');
  const family = new Set((process.env.LEDGER_ALLOWED_EMAILS || '').split(',')
    .map(email => email.trim().toLowerCase()).filter(Boolean));

  app.use('/api', async (req,res,next) => {
    res.set('Cache-Control','no-store');
    const host = req.headers.host || '';
    const allowed = production ? origin === 'https://' + host
      : /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) && req.socket.remoteAddress === '127.0.0.1';
    if (!allowed || (req.headers.origin && req.headers.origin !== (production ? 'https://' : 'http://') + host)
      || (req.headers['sec-fetch-site'] && !['same-origin','none'].includes(String(req.headers['sec-fetch-site']))))
      return res.status(403).json({error:'Open the app at its configured address.'});

    const reject = () => res.set('X-Ledger-Session','invalid').status(401).json({error:'Sign in again.'});
    const bearer = req.get('Authorization');
    if (!bearer || !/^Bearer \S+$/i.test(bearer)) return reject();
    if (!family.size) return res.status(503).json({error:'Set LEDGER_ALLOWED_EMAILS on the server and redeploy.'});
    if ((process.env.SUPABASE_URL || authUrl).trim().replace(/\/$/,'') !== authUrl)
      return res.status(503).json({error:'SUPABASE_URL must match the Amma’s Naap project.'});
    if (req.path === '/ledger' && !databaseKey())
      return res.status(503).json({error:'Set SUPABASE_SECRET_KEY on the server and redeploy.'});
    try {
      const result = await fetch(authUrl + '/auth/v1/user', {
        headers:{apikey:publishableKey, Authorization:bearer},
        signal:AbortSignal.timeout(10000),redirect:'error',cache:'no-store',
      });
      if (result.status === 401 || result.status === 403) return reject();
      if (!result.ok) throw new Error();
      const user = await result.json();
      if (!user.id || !user.email_confirmed_at || !family.has(user.email?.trim().toLowerCase()))
        return res.status(403).json({error:'This email needs confirmation and family approval to open the ledger.'});
      const actor=user.id;
      const lockRequest=req.path==='/ledger' && req.method==='POST' && req.body?.action==='appLock';
      const op=lockRequest?req.body.op:'check';
      if(lockRequest && !['setup','status','unlock','lock','touch','changePin'].includes(op))
        return res.status(400).json({error:'Invalid lock operation.'});
      const issue=op==='unlock'||op==='setup';
      const ticket=issue?randomUUID():req.get('X-App-Unlock')||'';
      if(!lockRequest && !uuid(ticket))return res.status(423).json({error:'Unlock the app.'});
      if(op==='changePin'){
        if(!uuid(ticket))return res.status(423).json({error:'Unlock the app.'});
        const {code,newCode}=req.body;
        if(![code,newCode].every(v=>typeof v==='string' && /^\d{6}$/.test(v)) || code===newCode)
          return res.status(400).json({error:'Enter a different six-digit PIN.'});
        const [state]=await scopedDb(actor,'rpc/change_app_pin','POST',{ticket,code,new_code:newCode});
        if(state.result==='locked')return res.status(423).json({error:'Unlock the app.'});
        return res.json({result:state.result});
      }
      const code=issue?req.body.code:'';
      if(issue && (typeof code!=='string'||!/^\d{6}$/.test(code)))return res.status(400).json({error:'Enter six digits.'});
      const [state]=await scopedDb(actor,'rpc/account_lock','POST',{op,code,ticket});
      if(lockRequest)return res.json({result:state.result,...(issue && state.result==='open'?{ticket}:{})});
      if(state.result!=='open')return res.status(423).json({error:'Unlock the app.'});
      res.locals.actor=actor;
      next();
    } catch {
      return res.status(503).json({error:'Could not verify your session. Try again.'});
    }
  });

  app.post('/api/ledger', async (req,res) => {
    try {
      if (!req.is('application/json')) throw new Failure(415,'JSON required.');
      const db=scopedDb.bind(null,res.locals.actor);
      const {action, record, id, updatedAt, items, expected} = req.body || {};
      if(action==='finance'){
        const {day}=req.body;
        if(!validDay(day))throw new Failure(400,'Choose a valid date.');
        const [data]=await db('rpc/finance_report','POST',{d:day});
        const staff=data.staff as unknown as Employee[];
        const salary=staff.reduce((sum,p)=>sum+(p.salary??0)-leave(p).deduction,0);
        return res.json({entries:data.entries,rates:data.rates,salary});
      }
      if(action==='addFinance'){
        const rows:Entry[]=req.body.rows;
        if(!validEntries(rows))throw new Failure(400,'Check names, dates and amounts.');
        await db('finance_entries','POST',rows.map(({id,name,amount,category,day})=>({id,name:name.trim(),amount,category,day})));
        return res.json({ok:true});
      }
      if(action==='voidFinance'){
        if(!uuid(id))throw new Failure(400,'Invalid entry.');
        await db('finance_entries?id=eq.'+id,'PATCH',{voided:true});
        return res.json({ok:true});
      }
      if(action==='leaveRates'){
        const {day,rates}=req.body;
        if(!validDay(day)||!validRates(rates))throw new Failure(400,'Check the rates and paid days.');
        const {full_day,half_day,paid}=rates;
        await db('leave_rates?on_conflict=owner_id,month','POST',{month:day.slice(0,7)+'-01',full_day,half_day,paid},undefined,true);
        return res.json({ok:true});
      }
      if(action==='orderAlerts'){
        const end=indiaDay(new Date(Date.now()+7*86400000));
        const page:{total?:number}={};
        const rows=await db('customer_records?select=serial_number,name,status,delivery_on,delivery_time'+
          '&status=neq.Delivered&delivery_on=lte.'+end+
          '&order=delivery_on.asc,delivery_time.asc.nullslast,serial_number.desc&limit=50','GET',undefined,page);
        return res.json({total:page.total??rows.length,items:rows.map(row=>({
          serialNumber:row.serial_number,name:row.name||'',status:row.status,
          deliveryOn:row.delivery_on,deliveryTime:row.delivery_time?.toString().slice(0,5)
        }))});
      }
      if(action==='billHistory'){
        const offset=req.body.offset??0;
        if(!Number.isSafeInteger(offset)||offset<0) throw new Failure(400,'Invalid page.');
        return res.json(await db('sent_bills?order=confirmed_at.desc,id.desc&limit=40&offset='+offset));
      }
      if(action==='confirmBill'){
        const row=receipt(req.body.bill);
        if(!row) throw new Failure(400,'Check the bill details and phone number.');
        try { await db('sent_bills','POST',row); }
        catch(e){
          if(!(e instanceof Failure) || e.status!==409) throw e;
          const [existing]=await db('sent_bills?id=eq.'+row.id);
          if(existing?.message!==row.message || existing?.phone!==row.phone) throw e;
        }
        return res.json({ok:true});
      }
      if (action === 'employees') {
        const cmd=req.body.cmd;
        if(!validCommand(cmd)) throw new Failure(400,'Check employee details, date and amount.');
        return res.json(await db('rpc/employee_month','POST',{cmd}));
      }
      if (action === 'list') {
        const records: CustomerRecord[] = [];
        const page:{total?:number}={};
        let before = 2147483648;
        for (;;) {
          const rows = await db('customer_records?order=serial_number.desc&limit=500' +
            (records.length ? '&serial_number=lt.' + before : ''),'GET',undefined,records.length?undefined:page);
          if (!rows.length) break;
          records.push(...rows.map(fromRow));
          const last = records[records.length-1].serialNumber;
          if (!(last < before)) throw new Failure(502,'Invalid page of records.');
          if(page.total!==undefined && records.length>=page.total)break;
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
      if (!rows.length && action!=='add') {
        const current=await db('customer_records?'+new URLSearchParams({id:'eq.'+id,select:'id',limit:'1'}));
        if (!current.length && action==='delete') return res.json({ok:true});
        return res.status(409).json({error:current.length
          ? 'A newer version exists. Review the latest entry before trying again.'
          : 'Entry no longer exists. Your changes were not saved.'});
      }
      if (rows.length !== 1) throw new Failure(502,'Could not confirm the save. Refresh records before retrying.');
      return res.json(fromRow(rows[0]));
    } catch (e) {
      if (e instanceof Failure) return res.status(e.status).json({error:e.message});
      res.status(502).json({error:'Database unavailable. Refresh to check before retrying.'});
    }
  });
}
