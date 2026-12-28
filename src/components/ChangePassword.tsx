import {useState, type FormEvent} from 'react';
import {authorizedFetch} from '../auth';
export default function ChangePassword() {
  const [busy,setBusy]=useState(false);
  const [saved,setSaved]=useState(false);
  const [problem,setProblem]=useState('');
  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(busy || saved) return;
    const fields=new FormData(event.currentTarget);
    const current=String(fields.get('current') ?? '');
    const password=String(fields.get('password') ?? '');
    if(password!==fields.get('confirm')) return setProblem('New PINs do not match.');
    if(current===password) return setProblem('Choose a different new PIN.');
    setBusy(true);
    setProblem('');
    try {
      const response=await authorizedFetch('/api/ledger',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'appLock',op:'changePin',code:current,newCode:password}),
        signal:AbortSignal.timeout(15000)
      });
      if(!response.ok) throw Error();
      const {result}=await response.json();
      if(result==='changed') setSaved(true);
      else if(result==='blocked') setProblem('Too many attempts. Try again in 15 minutes.');
      else if(result==='invalid') setProblem('Current PIN is incorrect.');
      else setProblem('Could not change your PIN. Try again.');
    } catch {
      setProblem('Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }
  return <section className="mx-auto max-w-xl px-4 py-6 space-y-4">
    <h1 className="font-display font-semibold text-3xl">Change PIN</h1>
    {saved ? <p role="status" className="font-semibold">PIN changed successfully.</p> :
      <form onSubmit={save} className="bg-surface border border-line rounded-2xl p-5 space-y-4">
        <p className="text-sm">Enter six digits for each PIN.</p>
        {Object.entries({current:'Current PIN',password:'New PIN',confirm:'Confirm new PIN'}).map(([name,label])=>
          <label key={name} className="block font-semibold">{label}
            <input type="password" name={name} required readOnly={busy}
              autoComplete="off" inputMode="numeric" pattern="[0-9]{6}" minLength={6} maxLength={6}
              onInput={e=>{const field=e.currentTarget;field.value=field.value.replace(/[^0-9]/g,'')}}
              className="block mt-2 w-full rounded-xl bg-transparent border border-line p-3 text-base font-normal"/>
          </label>)}
        {problem && <p role="alert" className="text-danger">{problem}</p>}
        <button disabled={busy} className="w-full min-h-12 rounded-xl bg-accent text-accent-fg font-semibold disabled:opacity-60">
          {busy?'Saving…':'Save PIN'}
        </button>
      </form>}
  </section>;
}
