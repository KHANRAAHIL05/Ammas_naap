import {useState, type FormEvent} from 'react';
import {createClient} from '@supabase/supabase-js';
import {auth} from '../auth';
import {authUrl, publishableKey} from '../authConfig';

export default function ChangePassword({owner}:{owner:string}) {
  const [busy,setBusy]=useState(false);
  const [saved,setSaved]=useState(false);
  const [problem,setProblem]=useState('');
  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(busy || saved) return;
    const fields=new FormData(event.currentTarget);
    const current=String(fields.get('current') ?? '');
    const password=String(fields.get('password') ?? '');
    if(password!==fields.get('confirm')) return setProblem('New passwords do not match.');
    if(current===password) return setProblem('Choose a different new password.');
    setBusy(true);
    setProblem('');
    try {
      const {data:{user},error}=await auth.getUser();
      if(error || user?.id!==owner || !user.email){
        setProblem('Could not verify your account. Sign in again and retry.');
        return;
      }
      // Verify in memory so a failed attempt cannot replace the main session.
      const check=createClient(authUrl,publishableKey,{auth:{
        storageKey:'password-check',persistSession:false,autoRefreshToken:false,detectSessionInUrl:false
      }}).auth;
      const login=await check.signInWithPassword({email:user.email,password:current});
      if(login.error){
        setProblem(login.error.code==='invalid_credentials' ? 'Current password is incorrect.' :
          'Could not verify your password. Please try again later.');
        return;
      }
      try {
        if(login.data.user.id!==owner || (await auth.getSession()).data.session?.user.id!==owner){
          setProblem('Account changed. Sign in again.');
          return;
        }
        const result=await check.updateUser({password,current_password:current});
        if(result.error){
          setProblem(result.error.code==='weak_password' ? 'Choose a stronger password.' :
            'Could not change your password. Please try again.');
          return;
        }
        setSaved(true);
      } finally {
        await check.signOut({scope:'local'}).catch(()=>{});
      }
    } catch {
      setProblem('Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }
  return <section className="mx-auto max-w-xl px-4 py-6 space-y-4">
    <h1 className="font-display font-semibold text-3xl">Change password</h1>
    {saved ? <p role="status" className="font-semibold">Password changed successfully.</p> :
      <form onSubmit={save} className="bg-surface border border-line rounded-2xl p-5 space-y-4">
        <p className="text-sm">Use your Amma’s Naap password. Your Google password and app PIN stay the same.</p>
        {Object.entries({current:'Current password',password:'New password',confirm:'Confirm new password'}).map(([name,label])=>
          <label key={name} className="block font-semibold">{label}
            <input type="password" name={name} required readOnly={busy}
              autoComplete={name==='current'?'current-password':'new-password'}
              minLength={name==='current'?1:8} placeholder={name==='password'?'At least 8 characters':undefined}
              className="block mt-2 w-full rounded-xl bg-transparent border border-line p-3 text-base font-normal"/>
          </label>)}
        {problem && <p role="alert" className="text-danger">{problem}</p>}
        <button disabled={busy} className="w-full min-h-12 rounded-xl bg-accent text-accent-fg font-semibold disabled:opacity-60">
          {busy?'Saving…':'Save password'}
        </button>
      </form>}
  </section>;
}
