import {useEffect,useMemo,useState} from 'react';
import {ChevronRight,RefreshCw} from 'lucide-react';
import type {CustomerRecord} from '../types/ledger';
import {displayDate,indiaDay} from '../utils/delivery';
import {searchRecords} from '../utils/ledgerMath';
import {filters,orderState,dueLabel,byDeadline} from '../utils/orders';

export function OrdersView({records,open,refresh}:{
  records:CustomerRecord[],open:(record:CustomerRecord)=>void,refresh:()=>void
}) {
  const [today,setToday]=useState(()=>indiaDay());
  const [filter,setFilter]=useState<typeof filters[number]>('All');
  const [query,setQuery]=useState('');
  const [limit,setLimit]=useState(40);
  useEffect(()=>{
    const update=()=>setToday(indiaDay());
    const timer=setInterval(update,60000);
    document.addEventListener('visibilitychange',update);
    return ()=>{ clearInterval(timer); document.removeEventListener('visibilitychange',update); };
  },[]);
  const matches=useMemo(()=>searchRecords(records,query).sort(byDeadline),[records,query]);
  const shown=matches.filter(r=>filter==='All'||orderState(r,today)===filter);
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
        <span className="block text-lg tabular-nums">{f==='All'?matches.length:matches.filter(r=>orderState(r,today)===f).length}</span>{f}
      </button>)}
    </div>
    {!shown.length && <p role="status" className="p-6 text-center">{query?'No matching orders.':'No orders in this group.'}</p>}
    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      {shown.slice(0,limit).map(r=><button key={r.id} onClick={()=>open(r)}
        className="min-w-0 rounded-2xl border border-line bg-surface p-4 text-left shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
          <span className="font-mono">#{r.serialNumber}</span>
          <span className={orderState(r,today)==='Overdue'?'text-danger':'text-accent'}>{dueLabel(r,today)}</span>
        </div>
        <div className="flex items-center justify-between gap-2 mt-2">
          <h2 className="truncate font-display text-xl font-semibold">{r.name || r.phone || 'Order #'+r.serialNumber}</h2>
          <ChevronRight size={20} className="shrink-0"/>
        </div>
        <p className="my-1 text-sm text-ink-muted">{[r.status!=='Delivered' && r.status,r.garmentCount && r.garmentCount+(r.garmentCount===1?' garment':' garments'),r.garmentType].filter(Boolean).join(' · ')}</p>
        {r.deliveryOn && <p className="font-semibold">{r.status==='Delivered'?'Scheduled for':'Due'} {displayDate(r.deliveryOn)}</p>}
        {r.acceptedOn && <p className="text-sm text-ink-muted">Accepted {displayDate(r.acceptedOn)}</p>}
      </button>)}
    </div>
    {shown.length>limit && <button className="min-h-12 w-full rounded-xl border border-line bg-surface" onClick={()=>setLimit(n=>n+40)}>Show more orders</button>}
  </section>;
}
