import test from 'node:test';
import assert from 'node:assert/strict';
import {paise,money,payroll,validCommand,type Employee} from './employees';
import {indiaDay} from './delivery';

const id='c04cd6ad-c8c1-4dbc-bb24-36b24306d27d';
const date='2026-12-28';
test('advances reduce monthly pay but attendance does not',()=>{
  const person:Employee={id,name:'Example',phone:'9999999999',salary:paise('25000'),marks:{'2026-12-01':'A','2026-12-02':'P'},
    advances:['2000','3000','5000'].map(v=>({id:v,day:date,amount:paise(v)}))};
  assert.deepEqual(payroll(person),{balance:1500000,total:1000000,present:1,absent:1});
  assert.equal(money(payroll(person).balance!),'₹15,000');
  assert.equal(paise('12.30'),1230);
  assert.equal(paise('1.001'),0);
});
test('employee writes validate IDs, phone, dates, marks and pay',()=>{
  const cmd={op:'add' as const,date,employee:id,phone:'+919999999999',name:'Asha',amount:100};
  assert.ok(validCommand(cmd,date));
  assert.ok(!validCommand({...cmd,amount:-1},date));
  assert.ok(!validCommand({...cmd,phone:'bad'},date));
  assert.ok(!validCommand({...cmd,op:'advance'},date));
  assert.ok(!validCommand({...cmd,op:'mark'},date));
  assert.ok(!validCommand(cmd,'2026-12-27'));
  assert.ok(!validCommand({...cmd,date:'2026-02-30'},date));
});
test('date changes at Indian midnight',()=>{
  assert.equal(indiaDay(new Date('2026-12-31T18:29:59Z')),'2026-12-31');
  assert.equal(indiaDay(new Date('2026-12-31T18:30:00Z')),'2027-01-01');
});

test('employee removal requires a specific employee and valid date',()=>{
  assert.equal(validCommand({op:'archive',employee:id,date},date),true);
  assert.equal(validCommand({op:'archive',date},date),false);
  assert.equal(validCommand({op:'archive',employee:id,date:'2027-01-01'},date),false);
});
