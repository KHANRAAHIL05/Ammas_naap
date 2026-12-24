import type { CustomerRecord } from '../types/ledger';

export type Contact = Pick<CustomerRecord,'name'|'phone'|'alternatePhone'|'serialNumber'>;
export interface Extra { label:string; price:string }

export function findContacts(records:Contact[], query:string):Contact[] {
  const term = query.trim().toLowerCase();
  const digits = /^[+\d().\s-]+$/.test(term) ? term.replace(/\D/g,'') : '';
  const serial = term.replace(/^#/,'');
  return records.filter(r => !term || r.name.toLowerCase().includes(term) ||
    String(r.serialNumber) === serial ||
    (digits && [r.phone,r.alternatePhone].some(p=>p?.replace(/\D/g,'').includes(digits))))
    .map(({name,phone,alternatePhone,serialNumber})=>({name,phone,alternatePhone,serialNumber}));
}

export function recipient(raw:string) {
  const number = raw.trim().replace(/[\s()-]/g,'');
  if (/^\d{10}$/.test(number)) return '91'+number;
  if (/^0\d{10}$/.test(number)) return '91'+number.slice(1);
  if (/^\+?[1-9]\d{10,14}$/.test(number) || /^\+[1-9]\d{7,9}$/.test(number)) return number.replace(/^\+/,'');
  return '';
}

export function paise(value:string) {
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(value.trim())) return 0;
  const [whole,fraction=''] = value.trim().split('.');
  return Number(whole)*100 + Number(fraction.padEnd(2,'0'));
}
const money = new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'});
export const rupees = (amount:number)=>money.format(amount/100);

export function makeBill(person:Contact | {name:string; serialNumber?:never}, fee:string, extras:Extra[], date:string) {
  const base = paise(fee);
  const lines = extras.filter(x=>x.label.trim() || x.price.trim());
  if (!base || lines.some(x=>!x.label.trim() || !paise(x.price))) return null;
  const total = base + lines.reduce((sum,x)=>sum+paise(x.price),0);
  const heading = 'Khan’s Dazzle Boutique';
  const tidy = (value:string) => value.trim().replace(/\s+/g,' ').replace(/^./u, c=>c.toLocaleUpperCase('en-IN'));
  const customer = tidy(person.name);
  const rows = [
    {label:'Stitching', price:rupees(base)},
    ...lines.map(x=>({label:tidy(x.label),price:rupees(paise(x.price))})),
  ];
  const reference = person.serialNumber ? date + '  ·  #' + person.serialNumber : date;
  const thanks = 'Thank you for choosing us ♡';
  const message = [
    '*'+heading+'*',
    '',
    reference,
    ...(customer ? ['For '+customer] : []),
    '',
    ...rows.map(row=>'• '+row.label+'  —  '+row.price),
    '──────────────',
    '*Total: '+rupees(total)+'*',
    '',
    '_'+thanks+'_',
  ].join('\n');
  return {total,message,heading,customer,rows,reference,thanks};
}
