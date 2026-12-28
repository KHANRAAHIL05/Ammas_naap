import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,ChevronRight,ChevronLeft,Plus,Search,CalendarDays,Phone,Check,RefreshCw} from 'lucide-react';
import {useAutoRefresh} from '../hooks/useAutoRefresh';
import {auth,authorizedFetch,readLedger} from '../auth';
import {indiaDay,displayDate} from '../utils/delivery';
import {money,paise,leave,payroll,validCommand,type Command,type Employee} from '../utils/employees';
import type {CustomerRecord} from '../types/ledger';
import {searchRecords} from '../utils/ledgerMath';

const field='block mt-1 w-full min-w-0 min-h-12 rounded-xl border border-line-strong bg-surface px-3 text-base';
const primary='inline-flex items-center justify-center gap-1 rounded-xl min-h-12 bg-accent text-accent-fg font-semibold px-3 disabled:opacity-50';
const outline='inline-flex items-center justify-center gap-1 min-h-12 px-3 rounded-xl border border-line-strong bg-surface font-semibold';
const card='rounded-2xl bg-surface border border-line p-4 shadow-xs';
const title='font-display text-2xl font-semibold';
const page='mx-auto max-w-2xl px-4 py-5 space-y-4';
const monthName=(day:string)=>new Date(day).toLocaleDateString('en-IN',{month:'long',year:'numeric',timeZone:'UTC'});
const moveMonth=(day:string,n:number)=>{
  const d=new Date(day.slice(0,7)+'-01');
  d.setUTCMonth(d.getUTCMonth()+n);
  return d.toISOString().slice(0,10);
};
function Find({value,set,label}:{value:string,set:(q:string)=>void,label:string}){
  return <label className="flex items-center gap-2 bg-surface border border-line-strong px-4 rounded-2xl focus-within:ring-2 ring-accent">
    <Search size={21} className="text-ink-muted"/>
    <input type="search" aria-label={label} placeholder={label} className="min-h-[52px] w-full min-w-0 outline-none" value={value} onChange={e=>set(e.target.value)}/>
  </label>
}
export function CustomerList({records,open}:{records:CustomerRecord[],open:(r:CustomerRecord)=>void}){
  const [q,set]=useState('');
  const list=searchRecords(records,q);
  return <section className={page}>
    <h1 className={title}>Customer list</h1>
    <Find label="Name, phone or serial #" value={q} set={set}/>
    {!list.length && <p>No customers found.</p>}
    {list.map(r=><button className={card+' w-full flex items-center justify-between text-left'} key={r.id} onClick={()=>open(r)}>
      <div className="min-w-0 break-words"><span className="font-mono text-sm text-accent">#{r.serialNumber}</span>
        <h2 className="font-semibold text-lg">{r.name||'Unnamed customer'}</h2>
        <p className="font-mono">{[r.phone,r.alternatePhone].filter(Boolean).join(' · ')}</p>
        <p className="text-sm text-ink-muted">{[r.garmentType,r.status,r.deliveryOn&&displayDate(r.deliveryOn)].filter(Boolean).join(' · ')}</p>
      </div><ChevronRight className="shrink-0"/>
    </button>)}
  </section>
}

async function request(cmd:Command):Promise<Employee[]>{
  if(!validCommand(cmd)) throw Error('Check the name, phone, amount and date.');
  const res=cmd.op==="list"?await readLedger({action:"employees",cmd}):await authorizedFetch('/api/ledger',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'employees',cmd})});
  if(cmd.op==='list' && !res.ok){
    const detail=await res.json().catch(()=>null);
    const message=typeof detail?.error==='string'?detail.error:
      res.status===401?'Sign in again to load employees.':
      res.status===403?'Check your approved account and app address.':
      'Employee service unavailable. Retrying automatically.';
    throw Error(message+' (HTTP '+res.status+')');
  }
  if(cmd.op==='list' && !res.headers.get('content-type')?.includes('application/json')){
    throw Error('The employee service returned a web page. Open the production app.');
  }
  if(!res.ok) throw Error('Could not confirm the update. Refresh to check before retrying.');
  return res.json();
}

export function EmployeesView({calendarOnly=false,cache}:{calendarOnly?:boolean;cache:Map<string,Employee[]>}){
  const [today,setToday]=useState(()=>indiaDay());
  const [day,setDay]=useState(today);
  const [q,setQ]=useState('');
  const [id,select]=useState('');
  const [adding,setAdding]=useState(false);
  const month=day.slice(0,7);
  const [staff,setStaff]=useState<Employee[]>(()=>cache.get(month)??[]);
  const [loaded,setLoaded]=useState(()=>cache.has(month)?month:'');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const version=useRef(0);
  const syncing=useRef(false);
  const refresh=async(cmd:Command,background=false)=>{
    if(background && (busy || syncing.current))return false;
    syncing.current=true;
    const v=++version.current;
    if(!background){setBusy(true);setError('');}
    try{
      const data=await request(cmd);
      if(v!==version.current) return false;
      if(cmd.op!=='list')cache.clear();
      cache.set(cmd.date.slice(0,7),data);
      setError('');setStaff(data);setLoaded(cmd.date.slice(0,7));
      return true;
    }catch(e){if(v===version.current)setError((e as Error).message);return false;}
    finally{if(v===version.current){syncing.current=false;setBusy(false);}}
  };
  useEffect(()=>{
    void refresh({op:'list',date:month+'-01'},loaded===month);
    return ()=>{version.current++;syncing.current=false};
  },[month]);
  useEffect(()=>{
    const tick=()=>{
      const next=indiaDay();
      if(next!==today){setToday(next);setDay(next);}
    };
    const timer=setInterval(tick,15000);
    document.addEventListener('visibilitychange',tick);
    window.addEventListener('focus',tick);
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);window.removeEventListener('focus',tick);};
  },[today]);
  const people=staff.filter(p=>p.name.toLowerCase().includes(q.trim().toLowerCase())||p.phone.includes(q.trim()));
  const person=staff.find(p=>p.id===id);
  const back=()=>{setAdding(false);select('');setError('');window.scrollTo(0,0)};
  useAutoRefresh(()=>{if(!document.querySelector('main form'))void refresh({op:'list',date:day},true)},!adding);
  const load=()=>refresh({op:'list',date:day});
  const mark=(p:Employee,m:'A'|'P'|'H')=>refresh({op:'mark',employee:p.id,date:day,mark:m});
  const buttons=(p:Employee,full=false)=><div className={full?"grid grid-cols-3 gap-2 w-full":"flex gap-2"}>
    {(['A','H','P'] as const).map(m=>{
      const active=p.marks[day]===m;
      return <button type="button" key={m} aria-label={(m==='P'?'Present':m==='H'?'Half day':'Absent')+' '+p.name} aria-pressed={active}
        onClick={()=>{if(!active)void mark(p,m)}} className={(full?'w-full text-sm ':'w-[46px] text-xl ')+'h-[52px] inline-flex items-center justify-center rounded-xl font-bold border '+
        (m==='H'?(active?'bg-accent text-accent-fg':'bg-accent-tint text-accent border-accent'):m==='P'?(active?'bg-[#176247] border-[#176247] text-white':'bg-[#eff9f3] text-[#155638] border-[#a0cab5]'):
        (active?'bg-[#a22f3d] border-[#a22f3d] text-white':'bg-[#fff4f2] text-[#982534] border-[#eab6b1]'))}>
        {active&&!full&&<Check size={15}/>}{full?({A:'Absent',H:'Half day',P:'Present'}[m]):m}</button>
    })}
  </div>;
  return <section className={page}>
    {error&&<div role="alert" className="sticky top-16 z-10 p-3 bg-surface text-danger border rounded-xl"><p>{error}</p>
      <div className="flex flex-wrap gap-2 mt-2">
        <button onClick={load} className={outline}>Refresh</button>
        {!person && !adding && (location.origin.startsWith('https://') && location.origin!=='https://ammas-naap.vercel.app'
          ? <a className={outline} href="https://ammas-naap.vercel.app">Open production app</a>
          : <button className={outline} onClick={()=>void auth.signOut({scope:'local'})}>Sign out</button>)}
      </div></div>}
    <fieldset data-hold-release={!!person || adding || !!q || day!==today} disabled={busy} className="space-y-4 min-w-0" aria-busy={busy}>
      {(adding||person)&&<button onClick={back} className="flex items-center min-h-11 gap-2 font-semibold text-accent"><ArrowLeft size={20}/>Employees</button>}
      {adding?<AddEmployee key={today} save={async cmd=>{if(await refresh(cmd)){setDay(today);setQ('');back()}}} today={today}/>:
      person?<Profile key={id+month} person={person} day={day} today={today} setDay={setDay} save={async cmd=>{
        const ok=await refresh(cmd);
        if(ok && cmd.op==='archive')back();
        return ok;
      }} buttons={buttons(person,true)} loaded={loaded===month}/>:
      <>
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-display font-semibold text-[28px] leading-tight">{calendarOnly?'Employee calendar':'Welcome back'}</h1>
          <div className="shrink-0 text-right">
            <label className="relative inline-flex min-h-12 items-center gap-1.5 px-3 bg-surface rounded-xl border border-line-strong font-semibold text-sm">
              <CalendarDays size={18} className="text-accent"/>{displayDate(day)}
              <input type="date" aria-label="Attendance date" className="absolute inset-0 w-full h-full opacity-0" max={today} value={day}
                onClick={e=>{try{e.currentTarget.showPicker?.()}catch{}}}
                onChange={e=>{if(e.target.value&&e.target.value<=today)setDay(e.target.value)}}/>
            </label>
            {day!==today&&<button className="block ml-auto text-sm text-accent min-h-11 font-bold" onClick={()=>setDay(today)}>Today</button>}
          </div>
        </div>
        <Find value={q} set={setQ} label="Search employee name or phone"/>
        <div className="flex items-center justify-between gap-1">
          <h2 className={title}>Employees</h2>
          {calendarOnly?<button className={outline} onClick={load}><RefreshCw size={18}/>Refresh</button>:
          <button className={primary+' text-sm'} onClick={()=>setAdding(true)}><Plus size={18}/>Add employee</button>}
        </div>
        {!calendarOnly&&<div className="flex items-center justify-between text-sm font-medium">
          <span>A Absent · H Half day · P Present</span>
          <button className="min-h-11 px-1 text-accent flex items-center gap-1" onClick={load}><RefreshCw size={15}/>Refresh</button>
        </div>}
        {loaded!==month?(busy&&<p>Loading employees…</p>):!people.length?<p className={card}>{staff.length?'No matching employees.':'No employees yet. Add an employee from the Employees tab.'}</p>:
        <div className="space-y-3">{people.map(p=><div className={card+' flex items-center gap-2 !p-3'} key={p.id}>
          <button onClick={()=>{select(p.id);window.scrollTo(0,0)}} className="flex min-h-[52px] flex-1 min-w-0 items-center justify-between text-left">
            <span className="min-w-0"><strong className="block text-lg break-words">{p.name}</strong>
              <span className="text-sm text-ink-muted">{calendarOnly?'View calendar':p.marks[day]==='P'?'Present':p.marks[day]==='A'?'Absent':p.marks[day]==='H'?'Half day':'Unmarked'}</span></span>
            <ChevronRight className="shrink-0 text-ink-muted" size={19}/>
          </button>
          {!calendarOnly&&buttons(p)}
        </div>)}</div>}
      </>}
    </fieldset>
  </section>
}

type Save=(cmd:Command)=>Promise<boolean>;
function AddEmployee({save,today}:{save:(cmd:Command)=>void,today:string}){
  const [id]=useState(()=>crypto.randomUUID());
  return <form className={card+' space-y-4'} onSubmit={e=>{
    e.preventDefault();
    const data=new FormData(e.currentTarget);
    save({op:'add',employee:id,date:today,name:String(data.get('name')).trim(),phone:String(data.get('phone')).replace(/[ ()-]/g,''),amount:paise(String(data.get('salary')))});
  }}>
    <h1 className={title}>Add employee</h1>
    <label className="block">Employee name<input className={field} required name="name" maxLength={100}/></label>
    <label className="block">Phone number<input className={field} required type="tel" name="phone"/></label>
    <label className="block">Monthly salary (₹)<input className={field} required inputMode="decimal" name="salary"/></label>
    <button className={primary+' w-full'}>Confirm Add Employee</button>
  </form>
}

function Profile({person:p,day,today,setDay,save,buttons,loaded}:{
  person:Employee;day:string;today:string;setDay:(day:string)=>void;save:Save;buttons:React.ReactNode;loaded:boolean
}){
  const [mode,setMode]=useState<'salary'|'advance'|''>('');
  const [amount,setAmount]=useState('');
  const [date,setDate]=useState(day);
  const [removing,setRemoving]=useState('');
  const [requestId,setRequestId]=useState('');
  const off=leave(p);
  const {balance,total,present,absent}=payroll(p);
  const start=day.slice(0,7)+'-01';
  const next=moveMonth(day,1);
  const length=new Date(Date.parse(next)-86400000).getUTCDate();
  const days=Array.from({length},(_,i)=>start.slice(0,8)+String(i+1).padStart(2,'0'));
  const selected=p.advances.filter(a=>a.day===day);
  function begin(kind:'salary'|'advance'){
    setMode(kind);setAmount(kind==='salary'&&p.salary?String(p.salary/100):'');setDate(day);setRequestId(crypto.randomUUID());
  }
  return <>
    <header className="flex justify-between items-center gap-2 flex-wrap">
      <h1 className={title+' break-all'}>{p.name}</h1>
      <a href={'tel:'+p.phone} className="flex items-center gap-2 text-accent font-mono min-h-11"><Phone size={18}/>{p.phone}</a>
    </header>
    <div className="flex justify-between items-center">
      <button className={outline} aria-label="Previous month" onClick={()=>setDay(moveMonth(day,-1))}><ChevronLeft/></button>
      <h2 className="font-semibold">{monthName(day)}</h2>
      <button disabled={next>today} className={outline+' disabled:opacity-30'} aria-label="Next month" onClick={()=>setDay(next.slice(0,7)===today.slice(0,7)?today:next)}><ChevronRight/></button>
    </div>
    {!loaded?<p>Loading month…</p>:<>
      <div className="rounded-2xl bg-accent text-accent-fg p-5 space-y-3">
        <div className="flex flex-wrap justify-between"><span>Monthly salary</span><strong>{p.salary?money(p.salary):'Not set'}</strong></div>
        <div className="flex flex-wrap justify-between"><span>Unpaid off · {off.unpaid} days</span><strong>−{money(off.deduction)}</strong></div>
        <div className="flex flex-wrap justify-between"><span>Paid off · {off.paid} days</span><span>{off.half} half days</span></div>
        <div className="flex flex-wrap justify-between"><span>Advances</span><strong>{money(total)}</strong></div>
        <div className="border-t border-current/30 pt-3 flex items-center flex-wrap justify-between">
          <span>{balance!==null&&balance<0?'Overpaid':'Remaining pay'}</span>
          <strong className="text-3xl tabular-nums">{balance===null?'—':money(Math.abs(balance))}</strong>
        </div>
      </div>
      {!mode?<div className="grid grid-cols-2 gap-2">
        <button className={outline} onClick={()=>begin('salary')}>{p.salary?'Edit salary':'Set salary'}</button>
        <button className={primary} onClick={()=>begin('advance')}><Plus size={17}/>Add advance</button>
      </div>:<form className={card+' space-y-3'} onSubmit={async e=>{
        e.preventDefault();
        if(mode && await save({op:mode,date,amount:paise(amount),employee:p.id,id:requestId})){
          setDay(date);setMode('');
        }
      }}>
        <label className="block">{mode==='salary'?'Monthly salary (₹)':'Advance paid (₹)'}<input required className={field} inputMode="decimal" value={amount} onChange={e=>{setAmount(e.target.value);setRequestId(crypto.randomUUID())}}/></label>
        {mode==='salary'?<p>Applies from {monthName(day)} until the next salary change.</p>:
          <label className="block">Date paid<input type="date" required className={field} min={start} max={next>today?today:days[length-1]} value={date} onChange={e=>{setDate(e.target.value);setRequestId(crypto.randomUUID())}}/></label>}
        {amount&&!paise(amount)&&<p role="alert">Enter a positive amount with up to two decimal places.</p>}
        <div className="flex gap-2"><button className={outline} type="button" onClick={()=>setMode('')}>Cancel</button>
          <button className={primary+' flex-1'} disabled={!paise(amount)}>{mode==='salary'?'Save salary':'Confirm advance'}</button></div>
      </form>}
      <section className={card+' space-y-3 !px-2'}>
        <h2 className="px-2 font-display text-xl font-semibold">Attendance & advances</h2>
        <p className="px-2 text-sm">{present} present · {absent} absent · {off.half} half days · ₹ advance</p>
        <div className="grid grid-cols-7 gap-y-1 text-center">
          {['Su','Mo','Tu','We','Th','Fr','Sa'].map(n=><span key={n} className="text-sm text-ink-muted">{n}</span>)}
          {days.map((d,i)=>{
            const mark=p.marks[d],paid=p.advances.some(a=>a.day===d);
            return <button key={d} style={i===0?{gridColumnStart:new Date(start).getUTCDay()+1}:undefined}
              aria-label={displayDate(d)+(mark==='P'?' present':mark==='A'?' absent':mark==='H'?' half day':' unmarked')+(paid?' advance':'')}
              disabled={d>today} aria-pressed={d===day} onClick={()=>{setDay(d);setMode('')}}
              className={'min-h-[50px] rounded-xl disabled:opacity-35 aria-pressed:ring-2 ring-inset ring-accent '+(d===day?'bg-accent-tint':'')}>
              <span className="block">{i+1}</span>
              <span className={'block text-xs font-bold h-4 '+(mark==='A'?'text-danger':'text-accent')}>{mark} {paid?'₹':''}</span>
            </button>
          })}
        </div>
        <div className="flex flex-wrap gap-2 justify-between items-center border-t border-line px-2 pt-3">
          <div><strong>{displayDate(day)}</strong><p className="text-sm">{p.marks[day]==='P'?'Present':p.marks[day]==='A'?'Absent':p.marks[day]==='H'?'Half day':'Unmarked'}</p></div>
          {buttons}
        </div>
        <p className="px-2 text-sm">{selected.length?'Paid on this day · '+money(selected.reduce((sum,a)=>sum+a.amount,0)):'No advances on this day'}</p>
      </section>
      <section className={card}>
        <h2 className="font-display text-xl font-semibold mb-2">Advance history</h2>
        {!p.advances.length&&<p>No advances this month.</p>}
        {p.advances.map(a=><div key={a.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-1">
          <span>{displayDate(a.day)}</span><strong>{money(a.amount)}</strong>
          {removing===a.id?<div className="flex gap-2">
            <button className={outline} onClick={()=>setRemoving('')}>Cancel</button>
            <button className={outline+' text-danger'} onClick={async()=>{if(await save({op:'removeAdvance',id:a.id,employee:p.id,date:a.day}))setRemoving('')}}>Confirm removal</button>
          </div>:<button className="min-h-11 text-danger text-sm font-semibold" onClick={()=>setRemoving(a.id)}>Remove</button>}
        </div>)}
      </section>
      {!mode && <button className={outline+' w-full text-danger'} onClick={()=>{
        if(window.confirm('Remove '+p.name+' from active employees? Attendance, salaries and advances will stay in the database.'))
          void save({op:'archive',employee:p.id,date:day});
      }}>Remove employee</button>}
    </>}
  </>
}
