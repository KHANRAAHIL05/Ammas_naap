import type {IncomingMessage, ServerResponse} from 'node:http';
import {calendarFile} from '../src/utils/delivery.js';

// Format only the supplied date and serial. Never look up a customer.
export default function calendar(req:IncomingMessage,res:ServerResponse) {
  res.setHeader('Cache-Control','no-store');
  try {
    const params=new URL(req.url || '/', 'https://localhost').searchParams;
    const serial=Number(params.get('serial'));
    const file=calendarFile(serial,params.get('day') || '',params.get('time') || undefined);
    res.setHeader('Content-Type','text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition','inline; filename="delivery-'+serial+'.ics"');
    res.end(file);
  } catch { res.statusCode=400; res.end('Invalid delivery date or serial.'); }
}
