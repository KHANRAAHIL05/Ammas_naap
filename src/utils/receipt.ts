import {makeBill,type Extra} from './bill.js';
import {displayDate,orderError} from './delivery.js';

export type BillInput={id:string;name:string;phone:string;serial?:number;date:string;fee:string;extras:Extra[]};
export type Receipt={id:string;customer_name:string;phone:string;serial_number:number|null;total_paise:number;message:string;bill_date:string};
export function receipt(data:BillInput):Receipt|null {
  if (!data || typeof data.id!=='string'|| !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(data.id)
    || typeof data.name!=='string'||data.name.length>200||typeof data.phone!=='string'||!/^[1-9]\d{7,14}$/.test(data.phone)
    || !data.date || orderError({deliveryOn:data.date}) || typeof data.fee!=='string'
    || (data.serial!==undefined && (!Number.isSafeInteger(data.serial)||data.serial<1||data.serial>2147483647))
    || !Array.isArray(data.extras)||data.extras.length>60
    || data.extras.some(x=>typeof x?.label!=='string'||x.label.length>60||typeof x.price!=='string')) return null;
  const person=data.serial?{name:data.name,serialNumber:data.serial,phone:data.phone}:{name:data.name};
  const bill=makeBill(person,data.fee,data.extras,displayDate(data.date));
  if(!bill || bill.message.length>8000 || /data:\s*image|;base64,/i.test(bill.message)) return null;
  return {id:data.id,customer_name:bill.customer,phone:data.phone,serial_number:data.serial??null,
    total_paise:bill.total,message:bill.message,bill_date:data.date};
}
