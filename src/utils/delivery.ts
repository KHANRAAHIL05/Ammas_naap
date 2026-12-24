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

export function reminder(record: CustomerRecord, today: string) {
  if (!record.deliveryOn || record.status === 'Delivered') return '';
  const days = (Date.parse(record.deliveryOn) - Date.parse(today)) / 86400000;
  if (days < 0) return 'Overdue';
  return ['Due today','Due tomorrow','Due in 2 days','Due in 3 days'][days] || '';
}

// Only the serial goes to Calendar. 09:00 India time is 03:30 UTC.
export function calendarLink(serial: number, day: string) {
  const date = day.replaceAll('-','');
  const params = new URLSearchParams({action:'TEMPLATE', text:'Boutique delivery #' + serial,
    dates:date+'T033000Z/'+date+'T040000Z', ctz:'Asia/Kolkata'});
  return 'https://calendar.google.com/calendar/render?' + params;
}
