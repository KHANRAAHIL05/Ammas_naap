import test from 'node:test';
import assert from 'node:assert/strict';
import {receipt} from './receipt';
const input={id:crypto.randomUUID(),date:'2026-12-28',name:'example',phone:'919999999999',fee:'450',extras:[{label:'lace',price:'120.50'}]};
test('confirmed bill totals are calculated on the server for guests and saved records',()=>{
  const row=receipt({...input,total_paise:1} as typeof input);
  assert.equal(row?.total_paise,57050);
  assert.equal(row?.serial_number,null);
  assert.match(receipt({...input,serial:3463})!.message,/#3463/);
  assert.equal(receipt({...input,fee:'-15'}),null);
  assert.equal(receipt({...input,phone:'bad'}),null);
  assert.equal(receipt({...input,date:'2026-02-30'}),null);
});
