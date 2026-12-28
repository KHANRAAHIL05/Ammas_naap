import {indiaDay,orderError} from './delivery.js';

export type Employee = {
  id:string; name:string; phone:string; salary:number|null;
  rates?:import('./finance.js').Rates;
  marks:Record<string,'A'|'P'|'H'>;
  advances:{id:string;day:string;amount:number}[];
};
export type Command = {
  op:'add'|'mark'|'list'|'salary'|'advance'|'removeAdvance'|'archive';
  date:string; employee?:string; name?:string; phone?:string;
  amount?:number; mark?:'A'|'P'|'H'; id?:string;
};

export function paise(value:string){
  if(!/^\d{1,9}(\.\d{1,2})?$/.test(value.trim())) return 0;
  return Math.round(Number(value)*100);
}
export function money(amount:number){
  return '₹'+(amount/100).toLocaleString('en-IN',{minimumFractionDigits:amount%100?2:0});
}
export function leave(person:Employee){
  const rates=person.rates??{paid:0,full_day:0,half_day:0};
  let credit=rates.paid*2,unpaid=0,deduction=0,half=0;
  for(const day of Object.keys(person.marks).sort()){
    const mark=person.marks[day];
    if(mark==='P')continue;
    if(mark==='H')half++;
    const units=mark==='H'?1:2;
    const covered=Math.min(credit,units);
    credit-=covered;
    unpaid+=units-covered;
    deduction+=units===covered?0:units===2 && !covered?rates.full_day:rates.half_day;
  }
  return {half,unpaid:unpaid/2,paid:rates.paid-credit/2,deduction:Math.min(person.salary??0,deduction)};
}
export function payroll(person:Employee){
  const total=person.advances.reduce((sum,a)=>sum+a.amount,0);
  const marks=Object.values(person.marks);
  return {total,balance:person.salary===null?null:person.salary-total-leave(person).deduction,
    present:marks.filter(m=>m==='P').length,absent:marks.filter(m=>m==='A').length};
}
export function validCommand(c:Command,today=indiaDay()){
  if(!c || !c.date || orderError({deliveryOn:c.date}) || c.date>today) return false;
  if(c.op==='list') return true;
  const uuid=(s?:string)=>typeof s==='string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s);
  if(!uuid(c.employee)) return false;
  if(c.op==='archive') return true;
  if(c.op==='mark') return c.mark==='H'||c.mark==='P'||c.mark==='A';
  if(c.op==='removeAdvance') return uuid(c.id);
  if(!Number.isSafeInteger(c.amount)||!c.amount||c.amount<1||c.amount>99999999999) return false;
  if(c.op==='advance') return uuid(c.id);
  if(c.op==='salary') return true;
  return c.op==='add' && typeof c.name==='string' && c.name.trim().length>0 && c.name.length<=100 &&
    typeof c.phone==='string' && /^\+?\d{7,15}$/.test(c.phone);
}
