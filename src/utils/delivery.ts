import type { CustomerRecord } from '../types/ledger';

export function indiaDay(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone:'Asia/Kolkata', year:'numeric', month:'2-digit', day:'2-digit' }).format(now);
}

export function orderError({garmentCount, acceptedOn, deliveryOn, deliveryTime}: Partial<CustomerRecord>) {
  if (deliveryTime != null && (!deliveryOn || typeof deliveryTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(deliveryTime)))
    return 'Choose a delivery date and valid time.';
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
export function indiaTime(now=new Date()) {
  return now.toLocaleTimeString('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
}
export function displayTime(time?:string) {
  if (!time) return '';
  const hour=Number(time.slice(0,2));
  return ' · '+(hour%12||12)+time.slice(2)+(hour<12?' AM':' PM')+' IST';
}
function event(serial:number, day:string,time?:string) {
  if (!Number.isSafeInteger(serial) || serial<1 || !day || orderError({deliveryOn:day,deliveryTime:time})) throw new Error('Invalid delivery');
  if(time){
    const start=Date.parse(day+'T'+time+':00+05:30');
    const utc=(ms:number)=>new Date(ms).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
    return {title:'Boutique delivery #'+serial,start:utc(start),end:utc(start+30*60000)};
  }
  const next = new Date(day);
  next.setUTCDate(next.getUTCDate()+1);
  return {title:'Boutique delivery #'+serial, start:day.replaceAll('-',''),
    end:next.toISOString().slice(0,10).replaceAll('-','')};
}

export function calendarLink(serial:number,day:string,time?:string) {
  const {title,start,end}=event(serial,day,time);
  const params=new URLSearchParams({action:'TEMPLATE',text:title,dates:start+'/'+end});
  return 'https://calendar.google.com/calendar/render?'+params;
}

export function calendarFile(serial:number,day:string,time?:string) {
  const {title,start,end}=event(serial,day,time);
  const stamp=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Ammas Naap//Delivery//EN',
    'BEGIN:VEVENT','UID:delivery-'+serial+'@ammas-naap.vercel.app','DTSTAMP:'+stamp,
    (time?'DTSTART:':'DTSTART;VALUE=DATE:')+start,(time?'DTEND:':'DTEND;VALUE=DATE:')+end,'SUMMARY:'+title,
    'TRANSP:TRANSPARENT','END:VEVENT','END:VCALENDAR',''].join('\r\n');
}
