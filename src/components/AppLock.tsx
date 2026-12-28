import {useEffect,useState,type ReactNode,type FormEvent} from 'react';
import {LockKeyhole} from 'lucide-react';
import {auth,authorizedFetch,setUnlock} from '../auth';
import {Brand} from './Brand';

type LockState='loading'|'setup'|'locked'|'open'|'failed';
async function command(op:string,code='',ticket?:string){
  const response=await authorizedFetch('/api/ledger',{
    method:'POST',headers:{'Content-Type':'application/json',...(ticket?{'X-App-Unlock':ticket}:{})},
    body:JSON.stringify({action:'appLock',op,code}),signal:AbortSignal.timeout(15000)
  });
  if(!response.ok)throw Error('Check your account or connection.');
  return response.json();
}
export function AppLock({owner,email,children}:{owner:string;email?:string;children:ReactNode}){
  const [state,setState]=useState<LockState>('loading');
  const [message,setMessage]=useState('');
  const [working,setWorking]=useState(false);
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    let alive=true;
    setUnlock();
    command('status').then(data=>{
      if(alive)setState(data.result==='setup'?'setup':'locked');
    }).catch(()=>{if(alive)setState('failed')});
    return ()=>{alive=false;setUnlock()};
  },[owner,attempt]);
  useEffect(()=>{
    if(state!=='open')return;
    let active=true,last=Date.now(),sent=last;
    const lock=()=>{
      if(!active)return;
      active=false;
      setUnlock();
      setState('locked');
      setMessage('');
      void command('lock','',ticket).catch(()=>{});
    };
    const check=()=>{if(Date.now()-last>=300000)lock()};
    function activity(){
      check();
      if(active)last=Date.now();
    }
    const timer=window.setInterval(()=>{
      check();
      if(active && last>sent && !document.hidden){
        sent=last;
        command('touch').then(data=>{if(data.result!=='open')lock()}).catch(()=>{sent=0});
      }
    },5000);
    const events=['keydown','pointerdown','input','wheel','touchmove'];
    for(const event of events)window.addEventListener(event,activity,true);
    window.addEventListener('lock-now',lock);
    window.addEventListener('app-locked',lock);
    window.addEventListener('pageshow',check);
    document.addEventListener('visibilitychange',check);
    return ()=>{
      active=false;
      clearInterval(timer);
      for(const event of events)window.removeEventListener(event,activity,true);
      window.removeEventListener('lock-now',lock);
      window.removeEventListener('app-locked',lock);
      window.removeEventListener('pageshow',check);
      document.removeEventListener('visibilitychange',check);
    };
  },[state]);
  const [ticket,remember]=useState('');
  const setup=state==='setup';
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(working)return;
    const form=new FormData(e.currentTarget);
    const pin=String(form.get('pin'));
    if(setup && pin!==form.get('confirm')){setMessage('PINs must match.');return}
    e.currentTarget.reset();
    setWorking(true);setMessage('');
    try{
      const data=await command(setup?'setup':'unlock',pin);
      if(data.result==='open' && data.ticket){
        setUnlock(owner,data.ticket);remember(data.ticket);setState('open');
      }else if(data.result==='blocked')setMessage('Too many attempts. Wait 15 minutes.');
      else if(data.result==='invalid')setMessage('Incorrect PIN. Try again.');
      else {setState('loading');retry(n=>n+1)}
    }catch{setMessage('Could not unlock. Check your connection and retry.')}
    finally{setWorking(false)}
  }
  if(state==='open')return children;
  return <main className="min-h-dvh bg-paper text-ink grid place-items-center p-4">
    <section className="w-full max-w-sm rounded-3xl bg-surface border border-line p-6 space-y-4 text-center shadow-sm">
      <div className="font-display text-2xl font-semibold"><Brand/></div>
      <LockKeyhole className="mx-auto text-accent" size={32}/>
      <p className="text-sm break-all">{email}</p>
      {state==='loading'?<p>Checking app lock…</p>:state==='failed'?
        <button className="min-h-12 font-bold" onClick={()=>{setState('loading');retry(n=>n+1)}}>Couldn’t check access. Retry</button>:
        <form className="space-y-4" onSubmit={submit}>
          <h1 className="font-display text-2xl font-semibold">{setup?'Create your 6-digit PIN':'Enter your 6-digit PIN'}</h1>
          {(setup?['pin','confirm']:['pin']).map(name=><input key={name} required name={name}
            type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="off"
            placeholder={name==='pin'?'PIN':'Confirm PIN'} aria-label={name==='pin'?'PIN':'Confirm PIN'}
            className="min-h-14 w-full text-center tracking-widest text-lg border border-line-strong rounded-xl bg-paper"/>)}
          {message&&<p role="alert" className="text-danger">{message}</p>}
          <button className="min-h-14 bg-accent text-accent-fg rounded-xl w-full font-bold" disabled={working}>
            {working?'Checking…':setup?'Save PIN & open':'Unlock'}</button>
        </form>}
      <button className="min-h-12 font-bold text-accent" disabled={working} onClick={()=>void auth.signOut({scope:'local'})}>Sign out</button>
    </section>
  </main>
}
