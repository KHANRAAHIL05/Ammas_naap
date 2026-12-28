import {indiaDay,orderError} from './delivery.js';

export type Employee = {
  id:string; name:string; phone:string; salary:number|null;
  marks:Record<string,'A'|'P'>;
  advances:{id:string;day:string;amount:number}[];
};
export type Command = {
  op:'add'|'mark'|'list'|'salary'|'advance'|'removeAdvance'|'archive';
  date:string; employee?:string; name?:string; phone?:string;
  amount?:number; mark?:'A'|'P'; id?:string;
};

export function paise(value:string){
  if(!/^\d{1,9}(\.\d{1,2})?$/.test(value.trim())) return 0;
  return Math.round(Number(value)*100);
}
export function money(amount:number){
  return '₹'+(amount/100).toLocaleString('en-IN',{minimumFractionDigits:amount%100?2:0});
}
export function payroll(person:Employee){
  const total=person.advances.reduce((sum,a)=>sum+a.amount,0);
  const marks=Object.values(person.marks);
  return {total,balance:person.salary===null?null:person.salary-total,
    present:marks.filter(m=>m==='P').length,absent:marks.filter(m=>m==='A').length};
}
export function validCommand(c:Command,today=indiaDay()){
  if(!c || !c.date || orderError({deliveryOn:c.date}) || c.date>today) return false;
  if(c.op==='list') return true;
  const uuid=(s?:string)=>typeof s==='string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s);
  if(!uuid(c.employee)) return false;
  if(c.op==='archive') return true;
  if(c.op==='mark') return c.mark==='P'||c.mark==='A';
  if(c.op==='removeAdvance') return uuid(c.id);
  if(!Number.isSafeInteger(c.amount)||!c.amount||c.amount<1||c.amount>99999999999) return false;
  if(c.op==='advance') return uuid(c.id);
  if(c.op==='salary') return true;
  return c.op==='add' && typeof c.name==='string' && c.name.trim().length>0 && c.name.length<=100 &&
    typeof c.phone==='string' && /^\+?\d{7,15}$/.test(c.phone);
}
