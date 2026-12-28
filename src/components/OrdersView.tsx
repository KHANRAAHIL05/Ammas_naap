import {useEffect,useMemo,useState} from 'react';
import {ChevronRight,RefreshCw} from 'lucide-react';
import type {CustomerRecord} from '../types/ledger';
import {displayDate,indiaDay,indiaTime,displayTime} from '../utils/delivery';
import {searchRecords} from '../utils/ledgerMath';
import {canExtend,filters,orderState,dueLabel,byDeadline} from '../utils/orders';

export function OrdersView({records,open,refresh,save,serial}:{
  serial?:number;
  save:(record:CustomerRecord)=>Promise<boolean>,records:CustomerRecord[],open:(record:CustomerRecord)=>void,refresh:()=>void
}) {
  const [clock,setClock]=useState(()=>new Date());
  const today=indiaDay(clock), time=indiaTime(clock);
  const [filter,setFilter]=useState<typeof filters[number]>('All');
  const [query,setQuery]=useState(serial?'#'+serial:'');
  const [limit,setLimit]=useState(40);
  useEffect(()=>{
    const update=()=>setClock(new Date());
    const timer=setInterval(update,15000);
    document.addEventListener('visibilitychange',update);
    return ()=>{ clearInterval(timer); document.removeEventListener('visibilitychange',update); };
  },[]);
  const matches=useMemo(()=>/^#\d+$/.test(query)?records.filter(r=>r.serialNumber===Number(query.slice(1))):searchRecords(records,query).sort(byDeadline),[records,query]);
  const shown=matches.filter(r=>filter==='All'||orderState(r,today,time)===filter);
  return <section className="mx-auto max-w-6xl px-4 pt-5 space-y-4">
    <header className="flex items-center justify-between">
      <div><h1 className="font-display text-3xl font-semibold">Orders</h1>
        <p className="text-sm text-ink-muted">{displayDate(today)} · India</p></div>
      <button onClick={refresh} className="min-h-12 flex items-center gap-2 px-3 rounded-xl border border-line bg-surface"><RefreshCw size={17}/>Refresh</button>
    </header>
    <input type="search" aria-label="Search orders" placeholder="Name, phone or serial #" value={query}
      onChange={e=>{setQuery(e.target.value);setLimit(40);}}
      className="min-h-[52px] w-full rounded-xl border border-line-strong bg-surface px-4 text-base"/>
    <div className="grid grid-cols-4 gap-1 sm:gap-3">
      {filters.map(f=><button key={f} aria-pressed={filter===f} onClick={()=>{setFilter(f);setLimit(40);}}
        className={'rounded-xl py-2 text-xs sm:text-sm font-semibold border '+(filter===f?'bg-accent text-accent-fg border-accent':'bg-surface border-line')}>
        <span className="block text-lg tabular-nums">{f==='All'?matches.length:matches.filter(r=>orderState(r,today,time)===f).length}</span>{f}
      </button>)}
    </div>
    {!shown.length && <p role="status" className="p-6 text-center">{query?'No matching orders.':'No orders in this group.'}</p>}
    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      {shown.slice(0,limit).map(r=><article key={r.id}
        className="min-w-0 rounded-2xl border border-line bg-surface p-4 text-left shadow-sm">
        <button className="block w-full text-left" onClick={()=>open(r)}>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
          <span className="font-mono">#{r.serialNumber}</span>
          <span className={orderState(r,today,time)==='Overdue'?'text-danger':'text-accent'}>{dueLabel(r,today,time)}</span>
        </div>
        <div className="flex items-center justify-between gap-2 mt-2">
          <h2 className="truncate font-display text-xl font-semibold">{r.name || r.phone || 'Order #'+r.serialNumber}</h2>
          <ChevronRight size={20} className="shrink-0"/>
        </div>
        <p className="my-1 text-sm text-ink-muted">{[r.status!=='Delivered' && r.status,r.garmentCount && r.garmentCount+(r.garmentCount===1?' garment':' garments'),r.garmentType].filter(Boolean).join(' · ')}</p>
        {r.deliveryOn && <p className="font-semibold">{r.status==='Delivered'?'Scheduled for':'Due'} {displayDate(r.deliveryOn)}{displayTime(r.deliveryTime)}</p>}
        {r.acceptedOn && <p className="text-sm text-ink-muted">Accepted {displayDate(r.acceptedOn)}</p>}
        </button>
        {r.status!=='Delivered' && r.deliveryOn && r.deliveryOn<=today &&
          <Verify key={r.updatedAt} order={r} save={save} today={today} time={time}/>}
      </article>)}
    </div>
    {shown.length>limit && <button className="min-h-12 w-full rounded-xl border border-line bg-surface" onClick={()=>setLimit(n=>n+40)}>Show more orders</button>}
  </section>;
}

function Verify({order,save,today,time}:{
  order:CustomerRecord,save:(record:CustomerRecord)=>Promise<boolean>,today:string,time:string
}){
  const [editing,setEditing]=useState(false);
  const [day,setDay]=useState('');
  const [hour,setHour]=useState('');
  const primary='min-h-12 rounded-xl bg-accent text-accent-fg font-semibold px-2 disabled:opacity-50';
  const secondary='min-h-12 rounded-xl border border-line-strong text-accent font-semibold px-2';
  const valid=canExtend(order,day,hour,today,time);
  return <div className="border-t border-line pt-3 mt-3 space-y-3">
    {!editing ? <>
      <p className="font-semibold">Has this order been delivered?</p>
      <div className="grid grid-cols-2 gap-2">
        <button className={primary} onClick={()=>save({...order,status:'Delivered'})}>Yes, delivered</button>
        <button className={secondary} onClick={()=>setEditing(true)}>Need more time</button>
      </div>
    </> : <form className="space-y-3" onSubmit={async e=>{
      e.preventDefault();
      const now=new Date();
      if(!canExtend(order,day,hour,indiaDay(now),indiaTime(now))) return;
      if(await save({...order,deliveryOn:day,deliveryTime:hour||undefined})) setEditing(false);
    }}>
      <label className="block">New delivery date
        <input required type="date" min={today} value={day} onChange={e=>setDay(e.target.value)}
          className="block w-full min-w-0 min-h-12 border border-line-strong rounded-xl bg-surface px-2"/>
      </label>
      <label className="block">New time (India)
        <input type="time" required={day===today} value={hour} onChange={e=>setHour(e.target.value)}
          className="block w-full min-w-0 min-h-12 border border-line-strong rounded-xl bg-surface px-2"/>
      </label>
      {day && !valid && <p role="alert" className="text-danger">Choose a later time today or a future date.</p>}
      <p className="text-sm text-ink-muted">If you saved a calendar event, update it separately.</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={secondary} onClick={()=>setEditing(false)}>Cancel</button>
        <button disabled={!valid} className={primary}>Save new date</button>
      </div>
    </form>}
  </div>;
}
