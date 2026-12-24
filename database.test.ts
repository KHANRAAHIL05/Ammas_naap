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
  assert.equal(Object.keys(row).length,51);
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
  let authorization='';
  const send=(data:object,path='ledger')=>original(url+'/api/'+path,{method:'POST',
    headers:{'Content-Type':'application/json',authorization},body:JSON.stringify(data)});
  assert.equal((await send({action:'list'})).status,401);
  assert.equal((await send({},'scan')).status,401);
  authorization='Bearer invalid';
  global.fetch=async()=>Response.json({},{status:401});
  assert.equal((await send({action:'list'})).status,401);
  global.fetch=async()=>Response.json({id:'1',email:'guest@example.com',email_confirmed_at:'now'});
  assert.equal((await send({},'scan')).status,403);
  assert.equal((await send({action:'list'})).status,403);
  global.fetch=async()=>Response.json({id:'1',email:'family@example.com'});
  assert.equal((await send({action:'list'})).status,403);
  authorization='Bearer valid';
  const row=toRow(record,true);
  global.fetch=async(input,opts)=>{
    const target=new URL(String(input));
    if(target.pathname==='/auth/v1/user'){
      assert.equal(new Headers(opts?.headers).get('authorization'),'Bearer valid');
      return Response.json({id:'1',email:'family@example.com',email_confirmed_at:'now'});
    }
    assert.equal(new Headers(opts?.headers).get('apikey'),'fake');
    if (target.pathname.endsWith('silai_restore_v1')) return new Response(null,{status:204});
    if (opts?.method==='PATCH' && target.searchParams.get('updated_at')!=='eq.2026-01-02') return Response.json([]);
    return Response.json(target.searchParams.has('serial_number')?[]:[row]);
  };
  assert.deepEqual(await (await send({action:'list'})).json(),[record]);
  for(const action of ['add','edit','delete']){
    assert.deepEqual(await (await send({action,record,id:record.id,updatedAt:record.updatedAt})).json(),record);
  }
  assert.equal((await send({action:'edit',record,id:record.id,updatedAt:'old'})).status,409);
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

import {indiaDay,reminder,calendarLink} from './src/utils/delivery';
test('December order and January delivery in India',()=>{
  const order = {...record,garmentCount:4,acceptedOn:'2026-12-25',deliveryOn:'2027-01-05'};
  assert.deepEqual(fromRow(toRow(order,true)),order);
  assert.equal(indiaDay(new Date('2027-01-04T18:30:00Z')),'2027-01-05');
  assert.equal(reminder(order,'2027-01-01'),'');
  assert.equal(reminder(order,'2027-01-02'),'Due in 3 days');
  assert.equal(reminder(order,'2027-01-04'),'Due tomorrow');
  assert.equal(reminder(order,'2027-01-05'),'Due today');
  assert.equal(reminder(order,'2027-01-06'),'Overdue');
  assert.equal(reminder({...order,status:'Delivered'},'2027-01-06'),'');
  assert.match(calendarLink(3462,order.deliveryOn),/20270105T033000Z/);
  for(const garmentCount of [0,-1,2.5]) assert.throws(()=>toRow({...order,garmentCount}));
  for(const deliveryOn of ['2026-12-24','2027-02-29']) assert.throws(()=>toRow({...order,deliveryOn}));
});

import deadlines from './api/deadlines';
test('daily digest only sends to the configured recipient after activation',async t=>{
  const env=process.env;
  const original=global.fetch;
  t.after(()=>{process.env=env; global.fetch=original;});
  process.env={...env,CRON_SECRET:'test',WA_ENABLED:'false',WA_TO:'919999999999',WA_PHONE_ID:'123',WA_TOKEN:'fake',SUPABASE_SECRET_KEY:'fake',SUPABASE_URL:authUrl};
  const requests:string[]=[];
  global.fetch=async (url,init)=>{
    requests.push(String(url));
    if(String(url).includes('graph.facebook.com')){
      const msg=JSON.parse(String(init?.body));
      assert.equal(msg.to,process.env.WA_TO);
      assert.equal(msg.template.components[0].parameters[1].text,'#7 (today)');
      return Response.json({messages:[{id:'mock'}]});
    }
    return Response.json([{day:'2027-01-05',total:1,summary:'#7 (today)'}]);
  };
  const res={statusCode:0,setHeader(){},end(){}};
  const run=(authorization:string)=>deadlines({method:'GET',headers:{authorization}} as any,res as any);
  await run('wrong');
  assert.equal(res.statusCode,401);
  await run('Bearer test');
  assert.equal(requests.length,0);
  process.env.WA_ENABLED='true';
  await run('Bearer test');
  assert.equal(res.statusCode,204);
  assert.equal(requests.length,3);
});

import {summary,supported} from './push';
import * as webpush from 'web-push';
test('mobile summary and Android provider restriction',()=>{
  assert.equal(summary({late:2,today:0,tomorrow:1,soon:3}),'2 overdue · 1 due tomorrow · 3 due in 2–3 days');
  const s={endpoint:'https://fcm.googleapis.com/fcm/send/abcdefghijk:123',keys:{auth:'a'.repeat(22),p256dh:webpush.generateVAPIDKeys().publicKey}};
  assert.ok(supported(s));
  assert.ok(!supported({...s,endpoint:'https://example.com/fcm/send/abcdefghijk:123'}));
  const details=webpush.generateRequestDetails(s,'test',{vapidDetails:{...webpush.generateVAPIDKeys(),subject:'https://ammas-naap.vercel.app'}});
  assert.equal(details.method,'POST');
});
