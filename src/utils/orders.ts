import type { CustomerRecord } from '../types/ledger';
export const filters = ['All','Pending','Overdue','Delivered'] as const;
export function orderState(record:CustomerRecord,today:string) {
  if (record.status==='Delivered') return 'Delivered';
  return record.deliveryOn && record.deliveryOn<today ? 'Overdue' : 'Pending';
}
export function dueLabel(record:CustomerRecord,today:string) {
  if (record.status==='Delivered') return 'Delivered';
  if (!record.deliveryOn) return 'No due date';
  const days=(Date.parse(record.deliveryOn)-Date.parse(today))/86400000;
  if (days===0) return 'Due today';
  if (days===1) return 'Due tomorrow';
  if (days<0) return -days+(days===-1?' day':' days')+' overdue';
  return 'Due in '+days+' days';
}
export function byDeadline(a:CustomerRecord,b:CustomerRecord){
  const delivered=Number(a.status==='Delivered')-Number(b.status==='Delivered');
  return delivered || (a.status==='Delivered' ? b.updatedAt.localeCompare(a.updatedAt)
    : (a.deliveryOn||'z').localeCompare(b.deliveryOn||'z')) || b.serialNumber-a.serialNumber;
}
