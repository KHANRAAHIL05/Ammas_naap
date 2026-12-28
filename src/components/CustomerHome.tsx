import {useEffect,useState,useRef} from 'react';
import {Plus,ReceiptText,ChevronDown,RefreshCw} from 'lucide-react';
import {useAutoRefresh} from '../hooks/useAutoRefresh';
import {readLedger} from '../auth';
import {rupees} from '../utils/bill';
import {displayDate} from '../utils/delivery';
import type {Receipt} from '../utils/receipt';

export function CustomerHome({make,add,cache}:{cache:{current:Receipt[]|null};make:()=>void;add:()=>void}){
  const [rows,setRows]=useState<Receipt[]>(()=>cache.current??[]);
  const [busy,setBusy]=useState(!cache.current);
  const [error,setError]=useState(false);
  const [more,setMore]=useState(false);
  const pending=useRef(false);
  async function load(offset=0,background=false){
    if(pending.current)return;
    pending.current=true;
    if(!background){setBusy(true);setError(false)}
    try{
      const response=await readLedger({action:'billHistory',offset});
      if(!response.ok) throw Error();
      const list:Receipt[]=await response.json();
      if(!offset)cache.current=list;
      setError(false);
      if(background && rows.length>40 && list.length===40){
        setRows(old=>[...list,...old.filter(item=>!list.some(x=>x.id===item.id))]);
        return;
      }
      setMore(list.length===40);
      setRows(old=>offset?[...old,...list.filter(item=>!old.some(x=>x.id===item.id))]:list);
    }catch{setError(true)}finally{pending.current=false;setBusy(false)}
  }
  useEffect(()=>{void load(0,!!cache.current)},[]);
  useAutoRefresh(()=>void load(0,true));
  const action='flex gap-2 items-center justify-center min-h-14 font-bold rounded-xl ';
  return <section className="mx-auto max-w-6xl px-4 py-6 space-y-5">
    <h1 className="font-display text-3xl font-semibold">Customer</h1>
    <div className="grid grid-cols-2 gap-3">
      <button onClick={make} className={action+'bg-accent text-accent-fg'}><ReceiptText size={20}/>Make Bill</button>
      <button onClick={add} className={action+'border border-line-strong bg-surface text-accent'}><Plus size={20}/>New Entry</button>
    </div>
    <div className="flex items-center justify-between">
      <h2 className="font-display text-xl font-semibold">Sent bills</h2>
      <button className="flex items-center gap-2 text-accent min-h-11 font-semibold" disabled={busy} onClick={()=>load()}><RefreshCw size={16}/>Refresh</button>
    </div>
    {error?<p role="alert">Couldn’t load bill history. Tap Refresh to retry.</p>:busy?<p role="status">Loading bills…</p>:!rows.length&&
      <div className="rounded-2xl border border-line bg-surface py-14 px-6 text-center">
        <ReceiptText className="mx-auto text-accent mb-3" size={32}/><h3 className="font-display text-xl font-semibold">No sent bills yet</h3>
        <p className="mt-2 text-ink-muted">After sending a bill in WhatsApp, return here and confirm you sent it.</p>
      </div>}
    <div className="grid gap-3 items-start md:grid-cols-2 lg:grid-cols-3">
      {rows.map(r=><details key={r.id} className="group rounded-2xl bg-surface border border-line p-4 min-w-0">
        <summary className="flex items-center cursor-pointer gap-2 min-h-14">
          <span className="flex-1 min-w-0 break-words"><strong className="block">{r.customer_name||'Walk-in customer'}</strong>
            <span className="font-mono text-sm">+{r.phone}</span>
            <span className="block text-sm text-ink-muted">{displayDate(r.bill_date)}{r.serial_number?' · #'+r.serial_number:''}</span></span>
          <strong className="font-mono text-accent break-all max-w-[42%]">{rupees(r.total_paise)}</strong>
          <ChevronDown size={17} className="shrink-0 group-open:rotate-180"/>
        </summary>
        <p className="whitespace-pre-wrap break-words mt-3 pt-3 border-t border-line">{r.message}</p>
      </details>)}
    </div>
    {more&&<button disabled={busy} className={action+'w-full border border-line'} onClick={()=>load(rows.length)}>Older bills</button>}
  </section>;
}
