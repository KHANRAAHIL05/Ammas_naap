import type { CustomerRecord } from '../types/ledger';
export const filters = ['All','Pending','Overdue','Delivered'] as const;
export function orderState(record:Pick<CustomerRecord,'status'|'deliveryOn'|'deliveryTime'>,today:string,time='00:00') {
  if (record.status==='Delivered') return 'Delivered';
  return record.deliveryOn &&  (record.deliveryOn<today || (record.deliveryOn===today && record.deliveryTime && record.deliveryTime<time)) ? 'Overdue' : 'Pending';
}
export function dueLabel(record:Pick<CustomerRecord,'status'|'deliveryOn'|'deliveryTime'>,today:string,time='00:00') {
  if (record.status==='Delivered') return 'Delivered';
  if (!record.deliveryOn) return 'No due date';
  const days=(Date.parse(record.deliveryOn)-Date.parse(today))/86400000;
  if (days===0) {
    if (record.deliveryTime===time) return 'Due now';
    return orderState(record,today,time)==='Overdue' ? 'Overdue today' : 'Due today';
  }
  if (days===1) return 'Due tomorrow';
  if (days<0) return -days+(days===-1?' day':' days')+' overdue';
  return 'Due in '+days+' days';
}
export function byDeadline(a:CustomerRecord,b:CustomerRecord){
  const delivered=Number(a.status==='Delivered')-Number(b.status==='Delivered');
  return delivered || (a.status==='Delivered' ? b.updatedAt.localeCompare(a.updatedAt)
    : (a.deliveryOn||'z').localeCompare(b.deliveryOn||'z') || (a.deliveryTime||'z').localeCompare(b.deliveryTime||'z')) || b.serialNumber-a.serialNumber;
}

export function canExtend(record:CustomerRecord,day:string,time:string,today:string,now:string) {
  if(!day || !record.deliveryOn || day<today || day<record.deliveryOn) return false;
  if(day===today && (!time || time<=now)) return false;
  if(day===record.deliveryOn && (!time || time<=(record.deliveryTime||''))) return false;
  return true;
}
