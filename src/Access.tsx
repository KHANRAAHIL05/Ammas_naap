import {AppLock} from './components/AppLock';
import {Brand} from './components/Brand';
import { authReturnUrl } from './utils/authReturn';
import { useEffect, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, Scissors } from 'lucide-react';
import { auth } from './auth';
import { lazy, Suspense } from 'react';
import { authUrl, publishableKey } from './authConfig';
const App = lazy(()=>import('./App'));
import './access.css';

type Mode = 'login' | 'signup' | 'forgot' | 'reset';
const labels = {
  login: ['Welcome back', 'Sign in to your measurement register.', 'Sign in'],
  signup: ['Create account', 'Use an email approved by your family.', 'Create account'],
  forgot: ['Forgot password?', 'Enter your email to receive a reset link.', 'Send reset link'],
  reset: ['New password', 'Choose a new password for your account.', 'Save password'],
};

export default function Access() {
  const [session,setSession] = useState<Session | null | undefined>();
  const [mode,setMode] = useState<Mode>('login');
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [confirmation,setConfirmation] = useState('');
  const [visible,setVisible] = useState(false);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const [problem,setProblem] = useState('');
  function change(next:Mode) {
    setMode(next); setConfirmation(''); setPassword(''); setVisible(false); setMessage(''); setProblem('');
  }
  useEffect(()=>{
    const {data} = auth.onAuthStateChange((event,current)=>{
      if(event==='PASSWORD_RECOVERY') change('reset');
      if(event==='SIGNED_OUT') {change('login');setEmail('');}
      if(event==='SIGNED_IN') setPassword('');
      setSession(current);
    });
    return ()=>data.subscription.unsubscribe();
  },[]);

  async function google() {
    setBusy(true); setMessage(''); setProblem('');
    try {
      const settings = await fetch(authUrl+'/auth/v1/settings', {
        headers:{apikey:publishableKey}, cache:'no-store', signal:AbortSignal.timeout(10000),
      });
      if(settings.ok && (await settings.json()).external?.google === false) {
        setProblem('Google sign-in is not enabled yet. Please use email and password.');
        return;
      }
      const {error}=await auth.signInWithOAuth({
        provider:'google', options:{redirectTo:authReturnUrl(location.origin),queryParams:{prompt:'select_account'}},
      });
      if(error) throw error;
    } catch {
      setProblem('Google sign-in is unavailable. Check your connection or use email.');
    } finally {setBusy(false);}
  }

  async function submit(e:FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setProblem(''); setMessage('');
    const address=email.trim();
    try {
      if(mode==='login') {
        const {error}=await auth.signInWithPassword({email:address,password});
        if(error) throw error;
      } else if(mode==='signup') {
        const {data,error}=await auth.signUp({email:address,password,options:{emailRedirectTo:authReturnUrl(location.origin)}});
        if(error) throw error;
        if(!data.session) {change('login');setMessage('Check your email for a confirmation link before signing in.');}
      } else if(mode==='forgot') {
        const {error}=await auth.resetPasswordForEmail(address,{redirectTo:authReturnUrl(location.origin)});
        if(error) throw error;
        change('login');setMessage('If this email is registered, check your inbox for a reset link.');
      } else {
        if(password!==confirmation) throw new Error('Passwords do not match. Try again.');
        const {error}=await auth.updateUser({password});
        if(error) throw error;
        change('login');
      }
    } catch(e) {
      setProblem(e instanceof Error ? e.message : 'Please try again.');
    } finally {setBusy(false);}
  }

  if(session===undefined) return <main className="p-10 text-center" role="status">Opening Amma’s Naap…</main>;
  if(session && mode!=='reset') return <Suspense fallback={<main className="p-10 text-center">Opening records…</main>}><AppLock key={session.user.id} owner={session.user.id} email={session.user.email}><App owner={session.user.id}/></AppLock></Suspense>;
  const [title,subtitle,action]=labels[mode];
  return <main className="access">
    <div className="access-card">
      <header>
        <div className="maker"><Scissors size={25}/><Brand/></div>
        <svg aria-hidden="true" viewBox="0 0 400 270" fill="none" strokeLinecap="round">
          <g stroke="#f0c48c" strokeWidth="2.2">
            <path d="M-8 193C67 212 112 113 56 126C-3 140 112 276 217 209S345 77 288 80C239 82 237 162 307 171S387 139 415 129"/>
            <path d="M90 238C184 209 285 84 308 54C320 38 311 29 296 41C262 72 191 183 90 238Z" fill="#f8ebd2" stroke="#f8ebd2"/>
            <path d="M286 64L305 43" stroke="#752439" strokeWidth="6"/>
            <path d="M191 30C231 4 263 73 292 56C323 37 365 43 386 73"/>
          </g>
        </svg>
        <div className="register-label">Family measurement register</div>
      </header>
      <form onSubmit={submit}>
        <h1>{title}</h1><p>{subtitle}</p>
        {(mode==='login'||mode==='signup') && <>
          <button type="button" className="google" onClick={google} disabled={busy}>
            <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.09Z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.23 1.05-3.71 1.05-2.86 0-5.29-1.93-6.16-4.53H2.15v2.84A11 11 0 0 0 12 23Z"/>
              <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.15a11 11 0 0 0 0 9.88Z"/>
              <path fill="#EA4335" d="M12 5.37c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.54 10.54 0 0 0 12 1a11 11 0 0 0-9.85 6.06L5.84 9.9C6.71 7.3 9.14 5.37 12 5.37Z"/>
            </svg>
            Continue with Google
          </button>
          <div className="divider">or</div>
        </>}
        {mode!=='reset' && <label>Email address
          <span><Mail size={19}/><input type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={e=>setEmail(e.target.value)}/></span>
        </label>}
        {mode!=='forgot' && <div>
          <label htmlFor="password">Password</label>
          <div className="pass"><LockKeyhole size={19}/>
            <input id="password" type={visible?'text':'password'} required minLength={mode==='login'?1:8} autoComplete={mode==='login'?'current-password':'new-password'} placeholder={mode==='login'?'Enter your password':'At least 8 characters'} value={password} onChange={e=>setPassword(e.target.value)}/>
            <button type="button" onClick={()=>setVisible(!visible)} aria-label={visible?'Hide password':'Show password'}>{visible?<EyeOff size={20}/>:<Eye size={20}/>}</button>
          </div>
        </div>}
        {mode==='reset' && <label>Confirm password<input required type="password" autoComplete="new-password" value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></label>}
        {mode==='login' && <button type="button" className="forgot" disabled={busy} onClick={()=>change('forgot')}>Forgot password?</button>}
        {problem && <div role="alert">{problem}</div>}
        {message && <div role="status">{message}</div>}
        <button className="primary" disabled={busy}>{busy?'Please wait…':action}<ArrowRight size={20}/></button>
        <button className="switch" type="button" disabled={busy} onClick={()=>mode==='reset'?auth.signOut({scope:'local'}):change(mode==='login'?'signup':'login')}>
          {mode==='login'?'Create account':mode==='reset'?'Sign out':'Back to sign in'}
        </button>
      </form>
    </div>
  </main>;
}
