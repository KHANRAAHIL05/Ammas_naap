import type {IncomingMessage,ServerResponse} from 'node:http';
import type {PushSubscription} from 'web-push';
import {db} from '../database.js';
import {pushKeys,send,summary} from '../push.js';

export default async function morning(req:IncomingMessage & {body?:{ticket?:string}},res:ServerResponse) {
  const end=(code:number)=>{res.statusCode=code; res.end();};
  const ticket=req.body?.ticket;
  if (req.method!=='POST'||typeof ticket!=='string'||!(/^[0-9a-f-]{36}$/i.test(ticket))) return end(403);
  try {
    const [counts]=await db('rpc/naap_claim','POST',{token:ticket});
    if (!counts) return end(204);
    const family=(process.env.LEDGER_ALLOWED_EMAILS||'').split(',').map(x=>x.trim().toLowerCase());
    const devices=await db('naap_devices?select=id,subscription,account');
    const keys=await pushKeys();
    const results=await Promise.allSettled(devices.map(async device=>{
      if (!device.account || !family.includes(String(device.account))) return;
      try { await send(device.subscription as unknown as PushSubscription,keys,summary(counts),'delivery'); }
      catch(error) {
        if (![404,410].includes((error as {statusCode:number}).statusCode)) throw error;
        await db('naap_devices?id=eq.'+device.id,'DELETE');
      }
    }));
    end(results.some(x=>x.status==='rejected')?502:204);
  } catch { end(502); }
}
