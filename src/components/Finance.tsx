import {useEffect,useRef,useState,type FormEvent} from 'react';
import {ArrowLeft,Menu,Plus,X,Wallet,Smartphone,CreditCard,ChartNoAxesCombined,ReceiptText} from 'lucide-react';
import {authorizedFetch,readLedger} from '../auth';
import {useAutoRefresh} from '../hooks/useAutoRefresh';
import {indiaDay,displayDate} from '../utils/delivery';
import {money,paise} from '../utils/employees';
import {methods,costs,period,summarize,type Report,type Category,type Entry} from '../utils/finance';

const card='rounded-2xl border border-line bg-surface p-4 sm:p-5 space-y-4 shadow-xs min-w-0';
const field='w-full min-w-0 min-h-12 rounded-xl border border-line-strong bg-surface px-3 text-base';
const btn='min-h-12 inline-flex items-center justify-center gap-2 rounded-xl px-4 font-semibold disabled:opacity-50';
const primary=btn+' bg-accent text-accent-fg';
const icons=[Wallet,Smartphone,CreditCard];
const amountPattern='[0-9]{1,9}([.][0-9]{1,2})?';
function Line({label,value}:{label:string;value:number}){
  return <div className="flex justify-between gap-2 flex-wrap items-center"><span>{label}</span>
    <strong className="font-mono tabular-nums">{money(value)}</strong></div>
}
function makeEntry(day:string,category:Category,amount:number,name:string):Entry{
  return {id:crypto.randomUUID(),day,category,amount,name};
}
function EntryCategory({index}:{index:number}){
  const [category,setCategory]=useState('Material');
  return <>
    <label>Category<select className={field} name={'category'+index} value={category} onChange={e=>setCategory(e.target.value)}>
      {['Total sale',...costs].map(c=><option key={c}>{c}</option>)}
    </select></label>
    {category==='Total sale'&&<label className="col-span-2">Payment method
      <select className={field} name={'method'+index}>{methods.map(m=><option key={m}>{m}</option>)}</select>
    </label>}
  </>;
}
export function Finance({policy,back}:{policy:boolean;back:()=>void}){
  const [today,setToday]=useState(()=>indiaDay());
  const [day,setDay]=useState(today);
  const [expenses,setExpenses]=useState(false);
  const [weekly,setWeekly]=useState(false);
  const [editing,setEditing]=useState(false);
  const [batch,setBatch]=useState([0]);
  const [report,setReport]=useState<Report>();
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [dirty,setDirty]=useState(false);
  const [reset,setReset]=useState(0);
  const menu=useRef<HTMLDialogElement>(null);
  const version=useRef(0);
  const reading=useRef(false);
  const saving=useRef(false);
  const draft=useRef<{key:string;rows:Entry[]} | undefined>(undefined);
  const month=new Date(day).toLocaleDateString('en-IN',{month:'long',year:'numeric',timeZone:'UTC'});
  const dates=period(day);
  async function load(){
    const id=++version.current;
    reading.current=true;
    try{
      const res=await readLedger({action:'finance',day});
      if(!res.ok)throw Error();
      const result=await res.json();
      if(id===version.current){setReport(result);setError('')}
    }catch{
      if(id===version.current)setError('Could not refresh totals. Check your connection.');
    }finally{if(id===version.current)reading.current=false}
  }
  useEffect(()=>{void load();return ()=>{version.current++}},[day]);
  useAutoRefresh(()=>{
    const next=indiaDay();
    if(next!==today){
      setToday(next);
      if(day===today && !dirty && !saving.current){changeDay(next);return}
    }
    if(!reading.current&&!saving.current&&!dirty)void load();
  });
  function clear(){
    setDirty(false);setEditing(false);setBatch([0]);setReset(n=>n+1);
    setNotice('');draft.current=undefined;
  }
  function canLeave(){
    return !saving.current && (!dirty || window.confirm('Discard unsaved changes?'));
  }
  function changeDay(date:string){
    if(date && date!==day && date<=indiaDay() && canLeave()){
      clear();setReport(undefined);setDay(date);
    }
  }
  async function save(body:object){
    if(saving.current)return;
    saving.current=true;setBusy(true);version.current++;setNotice('');
    try{
      const res=await authorizedFetch('/api/ledger',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      if(!res.ok)throw Error(res.status===409?'This entry may already be saved. Check the list before adding it again.':'Could not confirm the save. Check the list before retrying.');
      clear();setNotice('Saved');await load();
    }catch(e){
      setNotice(e instanceof Error?e.message:'Check your connection.');
      await load();
    }finally{saving.current=false;setBusy(false)}
  }
  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    const val=(key:string)=>String(form.get(key)??'').trim();
    if(policy){
      const rates={paid:Number(val('paid')),full_day:paise(val('full_day')),half_day:paise(val('half_day'))};
      if(window.confirm('Apply these rates to all employees from '+month+' until the next rate change?'))void save({action:'leaveRates',day,rates});
      return;
    }
    const key=JSON.stringify([day,Array.from(form.entries())]);
    if(draft.current?.key!==key){
      const rows=expenses?batch.map(i=>makeEntry(day,(val('method'+i)||val('category'+i)) as Category,paise(val('amount'+i)),val('name'+i))):
        methods.map(m=>makeEntry(day,m,paise(val(m)),'Daily income')).filter(r=>r.amount);
      if(!rows.length||rows.some(r=>!r.name||!r.amount)){setNotice('Enter a positive amount for each entry and a name for each expense.');return}
      draft.current={key,rows};
    }
    void save({action:'addFinance',rows:draft.current.rows});
  }
  const summary=report&&summarize(report,day,!expenses && weekly);
  const daily=report?.entries.filter(r=>r.day===day)??[];
  const dailyTotal=daily.reduce((sum,r)=>sum+(methods.some(m=>m===r.category)?r.amount:0),0);
  const history=summary?.rows.filter(r=>expenses||methods.some(m=>r.category===m))??[];
  return <div className="min-h-screen bg-paper text-ink pb-12">
    <header className="border-b border-line bg-surface">
      <div className="max-w-5xl mx-auto flex items-center gap-3 px-4 py-2">
        <button aria-label={policy?'Back to More':'Finance menu'} className="min-h-12 px-3 rounded-xl bg-accent-tint text-accent flex items-center gap-1 font-semibold"
          onClick={()=>policy?(canLeave()&&back()):menu.current?.showModal()}>{policy?<><ArrowLeft size={18}/>Back to More</>:<Menu/>}</button>
        <div><div className="font-display font-semibold text-xl">Khanz Boutique</div>
          <div className="text-xs font-bold text-accent">{policy?'Amma’s Naap':'Finance'}</div></div>
      </div>
    </header>
    <dialog ref={menu} className="m-0 h-dvh max-h-none w-80 max-w-[90vw] bg-surface text-ink p-5">
      <div className="flex justify-between items-center mb-6"><strong>Khanz Boutique</strong>
        <button aria-label="Close menu" className={btn} onClick={()=>menu.current?.close()}><X/></button></div>
      <button className={btn} onClick={()=>{if(canLeave())back()}}><ArrowLeft/>Back to Amma’s Naap</button>
      {[false,true].map(exp=><button key={String(exp)} className={btn+' w-full justify-start '+(exp===expenses?'bg-accent-tint text-accent':'')}
        onClick={()=>{menu.current?.close();if(exp!==expenses&&canLeave()){clear();setExpenses(exp);window.scrollTo(0,0)}}}>
        {exp?<ReceiptText/>:<ChartNoAxesCombined/>}{exp?'Expense tracker':'Finance dashboard'}</button>)}
    </dialog>
    <main className={'mx-auto px-4 py-5 space-y-5 '+(policy?'max-w-xl':'max-w-5xl')}>
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="font-display text-3xl font-semibold">{policy?'Salary deductions':expenses?'Expense tracker':'Finance dashboard'}</h1>
        <input aria-label="Entry date" className={field+' max-w-44'} type="date" value={day} max={today} disabled={busy} onChange={e=>changeDay(e.target.value)}/>
      </div>
      {day!==today&&<button className={btn+' text-accent'} onClick={()=>changeDay(today)}>Go to today</button>}
      {error&&<p role="alert" className="text-danger">{error}<button onClick={()=>void load()} disabled={busy} className={btn}>Retry</button></p>}
      {notice&&<p role="status" className="rounded-xl p-3 bg-accent-tint font-semibold">{notice}</p>}
      {!report&&!error&&<p>Loading totals…</p>}
      {policy&&report&&<form key={reset} className={card} onChange={()=>{setDirty(true);setNotice('')}} onSubmit={submit}>
        <h2 className="font-semibold text-lg">From {month}</h2>
        <p>Applies to every employee until the next change. Set a rate to zero to switch it off.</p>
        {(['full_day','half_day','paid'] as const).map((k,i)=><label key={k} className="block">
          {['Absent day (₹)','Half day (₹)','Paid days off per month'][i]}
          <input name={k}  className={field+' mt-1'} required inputMode="decimal" type={i===2?'number':'text'} min="0" max={i===2?31:undefined} pattern={amountPattern}
            defaultValue={report.rates[k]/(i===2?1:100)}/></label>)}
        <p className="text-sm text-ink-muted">Paid leave covers absences in date order. Two half days use one paid day. Unmarked dates have no deduction.</p>
        <button disabled={busy||!dirty} className={primary+' w-full'}>Save settings</button>
      </form>}
      {!policy&&report&&summary&&<div className="grid md:grid-cols-2 gap-4 items-start">
        {expenses&&!editing&&<section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">{month}</h2>
          <button className={primary} onClick={()=>{setEditing(true);setNotice('')}}><Plus size={18}/>New entry</button></div>
          <Line label="Total sale" value={summary.sales}/>
          <Line label="Material" value={summary.sums.Material}/>
          <Line label="Salary" value={summary.salary}/>
          <p className="text-sm text-ink-muted">Payroll {money(report.salary)} after unpaid leave · Extra pay {money(summary.sums.Salary)}. Advances are included in payroll.</p>
          <Line label="Other" value={summary.sums.Other}/>
          <div className="bg-accent-tint text-accent-tint-text rounded-xl p-4 text-lg"><Line label="Profit before tax" value={summary.profit}/></div>
        </section>}
        {(!expenses||editing)&&<form key={reset} className={card} onChange={()=>{setDirty(true);setNotice('')}} onSubmit={submit}>
          <h2 className="font-display text-2xl font-semibold">{expenses?'New entry':'Daily income'}</h2>
          <p className="text-sm text-ink-muted">{displayDate(day)} · {expenses?'Salary is for extra pay only. Choose a payment method to add a sale.':'New amounts add to the saved income for this date.'}</p>
          <fieldset disabled={busy} className="space-y-3 min-w-0">
            {expenses?batch.map(i=><div key={i} className="grid grid-cols-2 gap-2 border-t border-line pt-3">
              <label className="col-span-2">Entry name<input className={field} required maxLength={100} name={'name'+i}/></label>
              <label>Amount (₹)<input className={field} inputMode="decimal" required pattern={amountPattern} name={'amount'+i}/></label>
              <EntryCategory index={i}/>
              {batch.length>1&&<button type="button" className={btn+' text-danger'} onClick={()=>setBatch(batch.filter(n=>n!==i))}>Remove</button>}
            </div>):methods.map((m,i)=>{
              const Icon=icons[i];
              return <label key={m} className="grid grid-cols-[7rem_1fr] items-center gap-2">
                <span className="flex gap-2 font-semibold"><Icon size={20} className="text-accent"/>{m}</span>
                <input aria-label={m+' (₹)'} name={m} className={field+' text-right font-mono'} inputMode="decimal" pattern={amountPattern} placeholder="₹ 0"/>
              </label>
            })}
            {expenses?<div className="flex justify-between">
              <button type="button" className={btn} onClick={()=>{if(canLeave())clear()}}>Cancel</button>
              <button type="button" className={btn+' text-accent'} disabled={batch.length>=30} onClick={()=>setBatch([...batch,Math.max(...batch)+1])}><Plus size={16}/>Add more</button>
            </div>:<Line label="Saved for this date" value={dailyTotal}/>}
            <button className={primary+' w-full'}>{busy?'Saving…':expenses?'Save entries':'Save income'}</button>
          </fieldset>
        </form>}
        {!expenses&&<section className={card}>
          <div className="grid grid-cols-2 bg-surface-muted rounded-xl p-1">
            {['Monthly','Weekly'].map((label,i)=><button key={label} aria-pressed={weekly===!!i} className={btn+(weekly===!!i?' bg-surface text-accent shadow-sm':'')} onClick={()=>setWeekly(!!i)}>{label}</button>)}
          </div>
          <p className="font-semibold">{weekly?displayDate(dates.start)+' – '+displayDate(dates.end):month}</p>
          {methods.map(m=><Line key={m} label={m} value={summary.sums[m]}/>)}
          <div className="rounded-xl bg-accent text-accent-fg p-4 text-lg"><Line label="Total income" value={summary.sales}/></div>
        </section>}
        <section className={card+(editing?'':' md:col-span-2')}>
          <h2 className="font-display text-xl font-semibold">{expenses?'Monthly entries':'Income history'}</h2>
          {!history.length&&<p className="text-ink-muted">No manual entries for this period.</p>}
          {history.map(r=><div key={r.id} className="flex items-center gap-2 border-t border-line pt-2">
            <div className="min-w-0 flex-1 break-words"><strong>{r.name}</strong><p className="text-sm">{displayDate(r.day)} · {r.category}</p></div>
            <span className="font-mono">{money(r.amount)}</span>
            <button className="min-w-11 min-h-11 grid place-items-center text-danger" disabled={busy||dirty||editing} aria-label={'Remove '+r.name}
              onClick={()=>{if(confirm('Remove '+r.name+' · '+money(r.amount)+' from totals?'))void save({action:'voidFinance',id:r.id})}}><X size={18}/></button>
          </div>)}
        </section>
      </div>}
    </main>
  </div>
}
