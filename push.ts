import * as webpush from 'web-push';
import {db} from './database.js';
import type {PushSubscription,VapidKeys} from 'web-push';

export async function pushKeys() {
  const read = async () => (await db('naap_push_config?select=keys'))[0]?.keys as unknown as VapidKeys;
  const saved = await read();
  if (saved) return saved;
  const keys = webpush.generateVAPIDKeys();
  try { await db('naap_push_config','POST',{id:1,keys}); return keys; }
  catch { const result = await read(); if (!result) throw new Error('Push unavailable'); return result; }
}

export function supported(s: PushSubscription) {
  return typeof s?.endpoint==='string' && /^https:\/\/fcm\.googleapis\.com\/(fcm\/send|wp)\/[\w:-]{10,2048}$/.test(s.endpoint)
    && typeof s.keys?.auth==='string' && /^[\w-]{22}$/.test(s.keys.auth)
    && typeof s.keys.p256dh==='string' && /^[\w-]{87}$/.test(s.keys.p256dh);
}

export async function send(s:PushSubscription,keys:VapidKeys,body:string,tag:string) {
  if (!supported(s)) throw new Error('Unsupported device');
  return webpush.sendNotification(s, JSON.stringify({body,tag}),{
    vapidDetails:{...keys,subject:'https://ammas-naap.vercel.app'}, TTL:36000, timeout:9000
  });
}

export function summary(row:Record<string,unknown>) {
  return Object.entries({late:'overdue',today:'due today',tomorrow:'due tomorrow',soon:'due in 2–3 days'})
    .filter(([key])=>Number(row[key])>0).map(([key,label])=>row[key]+' '+label).join(' · ');
}
