import type { CustomerRecord } from '../types/ledger';

export function indiaDay(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone:'Asia/Kolkata', year:'numeric', month:'2-digit', day:'2-digit' }).format(now);
}

export function orderError({garmentCount, acceptedOn, deliveryOn}: Partial<CustomerRecord>) {
  if (garmentCount != null && (!Number.isInteger(garmentCount) || garmentCount < 1 || garmentCount > 2147483647))
    return 'Enter a whole number of garments starting at 1.';
  for (const day of [acceptedOn, deliveryOn]) {
    if (day != null && (typeof day !== 'string' || !/^[1-9]\d{3}-\d\d-\d\d$/.test(day) ||
        !Number.isFinite(Date.parse(day)) || new Date(day).toISOString().slice(0,10) !== day))
      return 'Enter a valid date.';
  }
  return acceptedOn && deliveryOn && deliveryOn < acceptedOn ? 'Delivery cannot be before the acceptance date.' : '';
}

export function displayDate(day: string) {
  return new Date(day).toLocaleDateString('en-IN',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
}

// All-day events keep the register date on phones in different time zones.
function event(serial:number, day:string) {
  if (!Number.isSafeInteger(serial) || serial<1 || !day || orderError({deliveryOn:day})) throw new Error('Invalid delivery');
  const next = new Date(day);
  next.setUTCDate(next.getUTCDate()+1);
  return {title:'Boutique delivery #'+serial, start:day.replaceAll('-',''),
    end:next.toISOString().slice(0,10).replaceAll('-','')};
}

export function calendarLink(serial:number,day:string) {
  const {title,start,end}=event(serial,day);
  const params=new URLSearchParams({action:'TEMPLATE',text:title,dates:start+'/'+end});
  return 'https://calendar.google.com/calendar/render?'+params;
}

export function calendarFile(serial:number,day:string) {
  const {title,start,end}=event(serial,day);
  const stamp=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Ammas Naap//Delivery//EN',
    'BEGIN:VEVENT','UID:delivery-'+serial+'@ammas-naap.vercel.app','DTSTAMP:'+stamp,
    'DTSTART;VALUE=DATE:'+start,'DTEND;VALUE=DATE:'+end,'SUMMARY:'+title,
    'TRANSP:TRANSPARENT','END:VEVENT','END:VCALENDAR',''].join('\r\n');
}
