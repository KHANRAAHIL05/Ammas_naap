import test from 'node:test';
import assert from 'node:assert/strict';
import {findContacts, makeBill, recipient} from './bill';
const person={name:'Sample',phone:'98765 43210',alternatePhone:'12345 67890',serialNumber:3462,notes:'private',measurements:{waist:'32'}};
test('contact search returns only contact fields',()=>{
  for(const query of ['amp','76543','4567','#3462']){
    const [result]=findContacts([person],query);
    assert.equal(result.serialNumber,3462);
    assert.ok(!('notes' in result) && !('measurements' in result));
  }
  const records=Array.from({length:35},(_,i)=>({...person,serialNumber:i+1}));
  for(const term of ['', '  ']){
    const contacts=findContacts(records,term);
    assert.equal(contacts.length,35);
    assert.equal(contacts[34].serialNumber,35);
    assert.ok(!('measurements' in contacts[0]));
  }
  assert.equal(findContacts(records,'#35').length,1);
  assert.equal(findContacts(records,'Unknown').length,0);
});
test('bill requires stitching and skips unused extras',()=>{
  for(const amount of ['','0','-30','1e2','12.003']) assert.equal(makeBill(person,amount,[],'Today'),null);
  assert.equal(makeBill(person,'40',[{label:'Lining',price:''}],'Today'),null);
  const result=makeBill(person,'500.10',[{label:'',price:''},{label:'Lining',price:'80.20'},{label:'Lace',price:'20'}],'Today')!;
  assert.equal(result.total,60030);
  assert.ok(result.message.includes("Total: ₹600.30"));
  assert.doesNotMatch(result.message, /before tax|stitching bill|resham/i);
  assert.deepEqual(result.message.split("\n").slice(0,3), ["*Khan’s Dazzle Boutique*","","Today  ·  #3462"]);
  assert.ok(result.message.includes('600.30') && !result.message.includes('private'));
});
test('WhatsApp phone formatting',()=>{
  assert.equal(recipient('98765 43210'),'919876543210');
  assert.equal(recipient('+1 (204) 555-0123'),'12045550123');
  assert.equal(recipient('123'),'');
});
test('a standalone bill needs only the fee and has no ledger reference',()=>{
  const bill=makeBill({name:''},'450',[],'Today')!;
  assert.equal(bill.reference,'Today');
  assert.doesNotMatch(bill.message,/#|undefined|For /);
  assert.equal(bill.total,45000);
  assert.match(makeBill({name:'guest'},'450',[{label:'lace',price:'50'}],'Today')!.message,/For Guest[\s\S]*Total: ₹500.00/);
});
