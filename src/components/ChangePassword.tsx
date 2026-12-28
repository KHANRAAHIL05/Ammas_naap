import {useState} from 'react';
import {auth} from '../auth';
import {authReturnUrl} from '../utils/authReturn';

export default function ChangePassword({owner}:{owner:string}) {
  const [busy,setBusy]=useState(false);
  const [sent,setSent]=useState(false);
  const [problem,setProblem]=useState('');
  async function send(){
    if(busy || sent) return;
    setBusy(true);
    setProblem('');
    try {
      const {data:{user},error}=await auth.getUser();
      if(error || user?.id!==owner || !user.email){
        setProblem('Could not verify your account. Sign in again and retry.');
        return;
      }
      const result=await auth.resetPasswordForEmail(user.email,{
        redirectTo:authReturnUrl(location.origin)
      });
      if(result.error) throw result.error;
      setSent(true);
    } catch {
      setProblem('Could not send the link. Wait a minute and try again.');
    } finally {
      setBusy(false);
    }
  }
  return <section className="mx-auto max-w-xl px-4 py-6 space-y-4">
    <h1 className="font-display font-semibold text-3xl">Change password</h1>
    <div className="bg-surface border border-line rounded-2xl p-5 space-y-4">
      <p>Use a link sent to your sign-in email to choose a new password for Amma’s Naap.</p>
      <p className="text-sm">Your Google password and six-digit app PIN will stay the same.</p>
      {problem && <p role="alert" className="text-danger">{problem}</p>}
      {sent ? <p role="status" className="font-semibold">Check your inbox and open the link to finish changing your password.</p> :
        <button onClick={send} disabled={busy} className="w-full min-h-12 rounded-xl bg-accent text-accent-fg font-semibold disabled:opacity-60">
          {busy?'Sending…':'Send reset link'}
        </button>}
    </div>
  </section>;
}
