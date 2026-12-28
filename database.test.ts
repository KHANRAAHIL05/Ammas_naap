import {authUrl} from './src/authConfig';
import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {installLedger,toRow,fromRow} from './database';
import {MEASUREMENT_FIELDS} from './src/utils/ledgerMath';
import type {CustomerRecord} from './src/types/ledger';

const record:CustomerRecord = {
  id:'demo', name:'Example', phone:'0012233445', alternatePhone:'0012223334',
  serialNumber:3462,status:'Ready',garmentType:'Blouse',notes:'Check fit',
  createdAt:'2026-01-01', updatedAt:'2026-01-02',
  measurements:Object.fromEntries(MEASUREMENT_FIELDS.map(({key},i)=>[key,i+' 1/2'])),
};

test('allow only ledger fields and round-trip all measurements',()=>{
  const row=toRow({...record,...{imageBase64:'discard',rawText:'discard'}},true);
  assert.equal(Object.keys(row).length,52);
  assert.deepEqual(fromRow(row),record);
  assert.throws(()=>toRow({...record,notes:'data:image/png;base64,abc'}));
});

test('ledger routes enforce family authorization, serial pagination and conflict handling',async t=>{
  const original=global.fetch;
  const env=process.env;
  process.env={...env,NODE_ENV:'production',LEDGER_ALLOWED_EMAILS:'family@example.com',
    SUPABASE_SECRET_KEY:'fake',SUPABASE_URL:authUrl};
  const app=express();
  app.use(express.json());
  const server=app.listen(0,'127.0.0.1');
  t.after(()=>{global.fetch=original;process.env=env;server.close()});
  await new Promise(resolve=>server.once('listening',()=>resolve(true)));
  const address=server.address() as {port:number};
  const url='http://127.0.0.1:'+address.port;
  process.env.APP_URL=url.replace('http:', 'https:');
  installLedger(app);
  let authorization='',ticket='';
  const send=(data:object,path='ledger')=>original(url+'/api/'+path,{method:'POST',
    headers:{'Content-Type':'application/json',authorization,'X-App-Unlock':ticket},body:JSON.stringify(data)});
  const staffRequest={action:'employees',cmd:{op:'list',date:'2025-01-01'}};
  assert.equal((await send(staffRequest)).status,401);
  assert.equal((await send({action:'list'})).status,401);
  assert.equal((await send({},'scan')).status,401);
  authorization='Bearer invalid';
  global.fetch=async()=>Response.json({},{status:401});
  assert.equal((await send({action:'list'})).status,401);
  global.fetch=async()=>Response.json({id:'1',email:'guest@example.com',email_confirmed_at:'now'});
  assert.equal((await send(staffRequest)).status,403);
  assert.equal((await send({},'scan')).status,403);
  assert.equal((await send({action:'list'})).status,403);
  global.fetch=async()=>Response.json({id:'1',email:'family@example.com'});
  assert.equal((await send({action:'list'})).status,403);
  authorization='Bearer valid';
  const actor='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const row=toRow(record,true);
  let listReads=0;
  global.fetch=async(input,opts)=>{
    const target=new URL(String(input));
    if(target.pathname==='/auth/v1/user'){
      assert.equal(new Headers(opts?.headers).get('authorization'),'Bearer valid');
      return Response.json({id:actor,email:'family@example.com',email_confirmed_at:'now'});
    }
    assert.equal(new Headers(opts?.headers).get('apikey'),'fake');
    const payload=JSON.parse(String(opts?.body||'{}'));
    if(target.pathname.includes('/rpc/'))assert.equal(payload.actor,actor);
    else if(opts?.method==='POST'){
      for(const entry of Array.isArray(payload)?payload:[payload])assert.equal(entry.owner_id,actor);
    }else assert.equal(target.searchParams.get('owner_id'),'eq.'+actor);
    if(target.pathname.endsWith('account_lock'))return Response.json([{result:payload.ticket===actor?'open':'locked'}]);
    if(target.pathname.endsWith('employee_month')) return Response.json([{name:'Test employee'}]);
    if (target.pathname.endsWith('silai_restore_v1')) return new Response(null,{status:204});
    if (target.searchParams.get('id')==='eq.missing') return Response.json([]);
    if (opts?.method==='PATCH' && target.searchParams.get('updated_at')!=='eq.2026-01-02') return Response.json([]);
    if(target.searchParams.get('limit')==='50'){
      assert.equal(target.searchParams.get('status'),'neq.Delivered');
      assert.match(target.searchParams.get('delivery_on')!,/^lte\.\d{4}-\d{2}-\d{2}$/);
      assert.equal(target.searchParams.get('select'),'serial_number,name,status,delivery_on,delivery_time');
      return Response.json([{...row,delivery_on:'2026-12-28',delivery_time:'13:30'}],{headers:{'Content-Range':'0-0/1'}});
    }
    if(target.searchParams.get('limit')==='500'){
      listReads++;
      assert.equal(new Headers(opts?.headers).get('prefer'),'count=exact');
      return Response.json([row],{headers:{'Content-Range':'0-0/1'}});
    }
    return Response.json(target.searchParams.has('serial_number')?[]:[row]);
  };
  assert.equal((await send(staffRequest)).status,423);
  ticket='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  assert.equal((await send(staffRequest)).status,423);
  ticket=actor;
  assert.deepEqual(await (await send({...staffRequest,actor:'someone-else'})).json(),[{name:'Test employee'}]);
  assert.equal((await send({action:'employees',cmd:{op:'invalid'}})).status,400);
  assert.deepEqual(await (await send({action:'list'})).json(),[record]);
  assert.equal(listReads,1);
  assert.deepEqual(await (await send({action:'orderAlerts'})).json(),{total:1,items:[{
    serialNumber:3462,name:'Example',status:'Ready',deliveryOn:'2026-12-28',deliveryTime:'13:30'
  }]});
  for(const action of ['add','edit','delete']){
    assert.deepEqual(await (await send({action,record,id:record.id,updatedAt:record.updatedAt})).json(),record);
  }
  assert.equal((await send({action:'edit',record,id:record.id,updatedAt:'old'})).status,409);
  const missing=await send({action:'edit',record,id:'missing',updatedAt:record.updatedAt});
  assert.equal(missing.status,409);
  assert.match((await missing.json()).error,/no longer exists/);
  assert.equal((await send({action:'delete',id:'missing',updatedAt:record.updatedAt})).status,200);
  assert.equal((await send({action:'restore',items:[record],expected:{}})).status,200);
});

test('empty entries rejected and absent measurements stay null',()=>{
  const empty={...record,measurements:{},phone:'',alternatePhone:'',name:' ',notes:''};
  assert.throws(()=>toRow(empty));
  const row=toRow({...empty,measurements:{salwarBelt:'34',plazoBelt:'33',zipper:'Side',chest:'  '}},true);
  assert.equal(row.name,null);
  assert.equal(row.phone,null);
  assert.equal(row.chest,null);
  assert.deepEqual(fromRow(row).measurements,{salwarBelt:'34',plazoBelt:'33',zipper:'Side'});
});

import {indiaDay,calendarFile,calendarLink} from './src/utils/delivery';
test('December order and January delivery in India',()=>{
  const order = {...record,garmentCount:4,acceptedOn:'2026-12-25',deliveryOn:'2027-01-05'};
  assert.deepEqual(fromRow(toRow(order,true)),order);
  assert.equal(indiaDay(new Date('2027-01-04T18:30:00Z')),'2027-01-05');
  assert.match(decodeURIComponent(calendarLink(3462,order.deliveryOn)),/20270105\/20270106/);
  for(const garmentCount of [0,-1,2.5]) assert.throws(()=>toRow({...order,garmentCount}));
  for(const deliveryOn of ['2026-12-24','2027-02-29']) assert.throws(()=>toRow({...order,deliveryOn}));
});

test('manual calendars preserve year-end dates and omit alarms',()=>{
  const file=calendarFile(3462,'2026-12-31');
  assert.ok(file.includes('DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101'));
  assert.ok(file.includes('SUMMARY:Boutique delivery #3462'));
  assert.ok(!file.includes('VALARM'));
  assert.throws(()=>calendarFile(2,'2027-02-29'));
  assert.throws(()=>calendarFile(2,'2027-01-01\r\nSUMMARY:bad'));
});

import {orderState,dueLabel,byDeadline} from './src/utils/orders';
test('Orders separates late, pending, undated and delivered across New Year',()=>{
  const today='2027-01-01';
  const late={...record,deliveryOn:'2026-12-31'};
  const due={...record,deliveryOn:today};
  const next={...record,deliveryOn:'2027-01-02'};
  const done:CustomerRecord={...late,status:'Delivered'};
  assert.equal(orderState(late,today),'Overdue');
  assert.equal(orderState(done,today),'Delivered');
  assert.equal(orderState(due,today),'Pending');
  assert.equal(dueLabel(due,today),'Due today');
  assert.equal(dueLabel(next,today),'Due tomorrow');
  assert.equal(dueLabel(late,today),'1 day overdue');
  assert.equal(dueLabel(record,today),'No due date');
  assert.deepEqual([done,record,next,due,late].sort(byDeadline),[late,due,next,record,done]);
});

import {canExtend} from './src/utils/orders';
import {indiaTime} from './src/utils/delivery';
test('delivery time survives database, validation and both calendar formats',()=>{
  const order={...record,deliveryOn:'2027-01-01',deliveryTime:'00:15'};
  assert.deepEqual(fromRow(toRow(order,true)),order);
  assert.equal(indiaTime(new Date('2026-12-31T18:45:00Z')),'00:15');
  assert.match(calendarFile(1,order.deliveryOn,order.deliveryTime),/DTSTART:20261231T184500Z/);
  assert.match(decodeURIComponent(calendarLink(1,order.deliveryOn,order.deliveryTime)),/20261231T184500Z\/20261231T191500Z/);
  assert.throws(()=>toRow({...order,deliveryOn:undefined}));
  assert.throws(()=>toRow({...order,deliveryTime:'24:00'}));
});
test('verify or extend orders in India time',()=>{
  const day='2027-01-05';
  const order={...record,deliveryOn:day,deliveryTime:'14:00'};
  assert.equal(dueLabel(order,day,'14:00'),'Due now');
  assert.equal(orderState(order,day,'14:01'),'Overdue');
  assert.equal(orderState({...order,status:'Delivered'},day,'14:01'),'Delivered');
  assert.equal(orderState({...order,deliveryTime:undefined},day,'23:59'),'Pending');
  assert.ok(!canExtend(order,day,'13:00',day,'12:00'));
  assert.ok(!canExtend(order,day,'15:00',day,'15:01'));
  assert.ok(canExtend(order,day,'16:00',day,'15:01'));
  assert.ok(canExtend(order,'2027-01-06','',day,'15:01'));
});
