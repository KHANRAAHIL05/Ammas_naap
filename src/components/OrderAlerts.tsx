import {useEffect,useRef,useState} from 'react';
import {Bell,ChevronRight,X} from 'lucide-react';
import {readLedger} from '../auth';
import {useAutoRefresh} from '../hooks/useAutoRefresh';
import {displayDate,displayTime,indiaDay,indiaTime} from '../utils/delivery';
import {byDeadline,dueLabel,orderState} from '../utils/orders';
import type {CustomerRecord} from '../types/ledger';

type Alert=Pick<CustomerRecord,'serialNumber'|'name'|'status'|'deliveryTime'> & {deliveryOn:string};
type Feed={items:Alert[];total:number};

export function OrderAlerts({records,open,draft}:{draft:boolean;records?:CustomerRecord[];open:(serial?:number)=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const pending=useRef(false);
  const [feed,setFeed]=useState<Feed>();
  const [error,setError]=useState(false);
  const [now,setNow]=useState(()=>new Date());
  const today=indiaDay(now),time=indiaTime(now);
  const end=indiaDay(new Date(now.getTime()+7*86400000));
  async function update(){
    setNow(new Date());
    if(records || pending.current)return;
    pending.current=true;
    try{
      const response=await readLedger({action:'orderAlerts'});
      if(!response.ok)throw Error();
      const data=await response.json();
      if(!Array.isArray(data.items))throw Error();
      setFeed(data);
      setError(false);
    }catch{setError(true)}finally{pending.current=false}
  }
  useEffect(()=>{if(!records)void update()},[!!records]);
  useAutoRefresh(update);
  const local=records?.filter((r):r is CustomerRecord & Alert=>
    r.status!=='Delivered' && !!r.deliveryOn && r.deliveryOn<=end).sort(byDeadline);
  const items=local?.slice(0,50)??feed?.items;
  const count=local?.length??feed?.total??0;
  function go(serial?:number){
    if((draft || document.querySelector('main form')) &&
      !window.confirm('Leave this screen and open Orders? Unsaved changes may be lost.'))return;
    dialog.current?.close();
    open(serial);
  }
  return <>
    <button aria-label="Order notifications" aria-haspopup="dialog" className="relative h-11 w-11 grid place-items-center rounded-full text-accent bg-accent-tint"
      onClick={()=>{dialog.current?.showModal();void update()}}>
      <Bell size={23}/>
      {count>0 && <span className="absolute -right-1 -top-1 rounded-full bg-[#aa2436] text-white text-xs font-bold min-w-5 px-1 leading-5">{count>99?'99+':count}</span>}
    </button>
    <dialog ref={dialog} role="dialog" aria-labelledby="delivery-alerts" className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-surface text-ink shadow-xl backdrop:bg-black/40">
      <div className="flex flex-col max-h-[80dvh]">
        <div className="px-5 py-4 border-b border-line flex items-center justify-between">
          <div><h2 id="delivery-alerts" className="font-display text-2xl font-semibold">Order updates</h2>
            <p className="text-sm text-ink-muted">Overdue, today and the next 7 days</p></div>
          <button className="h-11 w-11 grid place-items-center" aria-label="Close updates" onClick={()=>dialog.current?.close()}><X/></button>
        </div>
        <div className="overflow-y-auto overscroll-contain px-5">
          {error && !records?<p role="alert" className="py-4 text-danger">Couldn’t refresh orders. Retrying…</p>:
            !items?<p className="py-6">Checking deliveries…</p>:!count?<p className="py-6">No deliveries due in this period.</p>:null}
          {items?.map(r=><button key={r.serialNumber} onClick={()=>go(r.serialNumber)}
            className="w-full text-left py-4 flex gap-2 items-center justify-between border-b border-line">
            <span className="min-w-0">
              <span className={'block text-sm font-bold '+(orderState(r,today,time)==='Overdue'?'text-danger':'text-accent')}>{dueLabel(r,today,time)}</span>
              <strong className="block truncate my-1">{r.name||'Order'} · #{r.serialNumber}</strong>
              <span className="text-sm">{displayDate(r.deliveryOn)}{displayTime(r.deliveryTime)} · {r.status}</span>
            </span><ChevronRight className="shrink-0" size={20}/>
          </button>)}
          {count>50 && <p className="py-3">Showing the first 50 of {count} deliveries.</p>}
        </div>
        <button onClick={()=>go()} className="m-4 min-h-12 rounded-xl bg-accent text-accent-fg font-bold">View all orders</button>
      </div>
    </dialog>
  </>;
}
