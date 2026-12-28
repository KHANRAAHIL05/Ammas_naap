import {indiaDay,orderError} from './delivery.js';
export const methods=['Cash','UPI','Card'] as const;
export const costs=['Material','Salary','Other'] as const;
export type Category=typeof methods[number]|typeof costs[number];
export type Entry={id:string;day:string;name:string;category:Category;amount:number};
export type Rates={full_day:number;half_day:number;paid:number};
export type Report={entries:Entry[];rates:Rates;salary:number};

export function validDay(day:string){
  return typeof day==='string' && !!day && !orderError({deliveryOn:day}) && day<=indiaDay();
}
export const uuid=(id:unknown)=>typeof id==='string' && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);
const amount=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=99999999999;
export function validRates(r:Rates){
  return r && amount(r.full_day)&&amount(r.half_day)&&Number.isInteger(r.paid)&&r.paid>=0&&r.paid<=31;
}
export function validEntries(rows:Entry[]){
  return Array.isArray(rows)&&rows.length>0&&rows.length<=30&&rows.every(r=>r && uuid(r.id)&&
    validDay(r.day)&&r.day===rows[0].day&&amount(r.amount)&&r.amount>0&&typeof r.name==='string'&&
    r.name.trim() && r.name.length<=100 && [...methods,...costs].includes(r.category)) &&
    new Set(rows.map(r=>r.id)).size===rows.length;
}
export function period(day:string){
  const date=new Date(day);
  date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
  const start=date.toISOString().slice(0,10);
  date.setUTCDate(date.getUTCDate()+6);
  return {start,end:date.toISOString().slice(0,10)};
}
export function summarize(report:Report,day:string,weekly=false){
  const {start,end}=period(day);
  const rows=report.entries.filter(r=>weekly?r.day>=start&&r.day<=end:r.day.slice(0,7)===day.slice(0,7));
  const sums={Cash:0,UPI:0,Card:0,Material:0,Salary:0,Other:0};
  for(const row of rows)sums[row.category]+=row.amount;
  const sales=sums.Cash+sums.UPI+sums.Card;
  const salary=report.salary+sums.Salary;
  return {sums,sales,rows,salary,profit:sales-salary-sums.Material-sums.Other};
}
