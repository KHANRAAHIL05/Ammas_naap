import type {IncomingMessage, ServerResponse} from 'node:http';
import {db} from '../database.js';

export default async function deadlines(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Cache-Control','no-store');
  const finish = (status:number) => { res.statusCode=status; res.end(); };
  const {CRON_SECRET, WA_PHONE_ID, WA_TO, WA_TOKEN, WA_ENABLED} = process.env;
  if (req.method !== 'GET' || !CRON_SECRET || req.headers.authorization !== 'Bearer '+CRON_SECRET)
    return finish(401);
  if (WA_ENABLED !== 'true') return finish(204);
  if (!WA_TOKEN || !WA_PHONE_ID || !/^\d+$/.test(WA_PHONE_ID) || !WA_TO || !/^[1-9]\d{7,14}$/.test(WA_TO))
    return finish(503);
  try {
    const [digest] = await db('rpc/claim_delivery_digest','POST',{});
    if (!digest) return finish(204);
    const result = await fetch('https://graph.facebook.com/v27.0/'+WA_PHONE_ID+'/messages',{
      method:'POST', redirect:'error', signal:AbortSignal.timeout(15000),
      headers:{Authorization:'Bearer '+WA_TOKEN,'Content-Type':'application/json'},
      body:JSON.stringify({messaging_product:'whatsapp', to:WA_TO, type:'template',
        template:{name:'naap_daily_deadlines',language:{code:'en_US'},
          components:[{type:'body',parameters:[digest.total,digest.summary].map(text=>({type:'text',text:String(text)}))}]}})
    });
    const accepted = result.ok && Boolean((await result.json()).messages?.[0]?.id);
    await db('delivery_digest_log?day=eq.'+digest.day,'PATCH',{state:accepted?'accepted':'rejected'});
    return finish(accepted?204:502);
  } catch { return finish(502); }
}
