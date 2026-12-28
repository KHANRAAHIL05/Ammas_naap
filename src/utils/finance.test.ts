import test from 'node:test';
import assert from 'node:assert/strict';
import {leave,payroll,type Employee} from './employees';
import {period,summarize,validRates,validEntries,type Report} from './finance';

const rates={full_day:5000,half_day:2500,paid:1};
test('paid days cover marks in date order, then deduction reduces pay once',()=>{
 const p:Employee={name:'Test',phone:'',id:'a',salary:2500000,rates,marks:{'03':'A','02':'H','01':'H','04':'P'},advances:[{id:'x',amount:1000000,day:'01'}]};
 assert.deepEqual(leave(p),{paid:1,half:2,unpaid:1,deduction:5000});
 assert.equal(payroll(p).balance,1495000);
 delete p.marks['01'];
 assert.equal(leave(p).deduction,2500);
 assert.equal(leave({...p,rates:undefined}).deduction,0);
 assert.equal(leave({...p,salary:100}).deduction,100);
 assert.equal(validRates({...rates,paid:0}),true);
 assert.equal(validRates({...rates,paid:-1}),false);
});
test('Monday week crosses year boundary without inflating monthly profit',()=>{
 const row={name:'Sale',id:'12345678-1234-1234-1234-123456789012',category:'Cash' as const,day:'2025-12-31',amount:100000};
 const report:Report={salary:25000,rates,entries:[row,{...row,day:'2026-01-01',category:'Card'},{...row,category:'Material',amount:1000},{...row,category:'Salary',amount:500}]};
 assert.deepEqual(period(row.day),{start:'2025-12-29',end:'2026-01-04'});
 assert.equal(summarize(report,row.day,true).sales,200000);
 assert.equal(summarize(report,row.day).profit,73500);
 assert.equal(validEntries([row]),true);
 assert.equal(validEntries([row,row]),false);
 assert.equal(validEntries([{...row,amount:0}]),false);
});
