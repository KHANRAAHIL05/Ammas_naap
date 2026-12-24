import {useEffect,useState} from 'react';
import {authorizedFetch} from '../auth';

async function request(operation:string,subscription?:PushSubscription){
  const response=await authorizedFetch('/api/ledger',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action:'push',operation,subscription})
  });
  if (!response.ok) throw new Error('Alerts unavailable');
  return response.json();
}

export function DeliveryAlerts(){
  const [enabled,setEnabled]=useState(false);
  const [busy,setBusy]=useState(true);
  const [notice,setNotice]=useState('');
  const available='Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
  useEffect(()=>{
    if(!available) return;
    navigator.serviceWorker.getRegistration('/').then(async reg=>{
      const sub=await reg?.pushManager.getSubscription();
      if(sub) setEnabled((await request('status',sub)).enabled);
    }).catch(()=>setNotice('Could not check alerts. Try again.')).finally(()=>setBusy(false));
  },[available]);

  async function change(off:boolean){
    setBusy(true);
    setNotice('');
    try {
      if(!off && await Notification.requestPermission()!=='granted'){
        setNotice('Allow notifications for this site in Chrome settings, then try again.');
        return;
      }
      await navigator.serviceWorker.register('/alerts.js');
      const reg=await navigator.serviceWorker.ready;
      let sub=await reg.pushManager.getSubscription();
      if(off){
        if(sub){
          await request('off',sub);
          await sub.unsubscribe();
        }
        setEnabled(false);
        setNotice('Reminders turned off on this device.');
        return;
      }
      if(!sub){
        const {key}=await request('key');
        sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
      }
      await request('enable',sub);
      setEnabled(true);
      setNotice('Test sent. If it doesn’t appear, check Chrome notifications in Samsung Settings.');
    } catch {
      setNotice('Could not update alerts. Check your connection and Chrome notification permissions.');
    } finally { setBusy(false); }
  }

  return <section className="rounded-2xl border border-line bg-surface p-5 space-y-3">
    <h2 className="font-display text-lg font-semibold">Delivery reminders</h2>
    <p>At 9 AM India time, see orders due within 3 days and overdue orders. Alerts stay on after sign-out until you turn them off.</p>
    {available ? <>
      <button disabled={busy} onClick={()=>change(false)} className="w-full min-h-12 rounded-xl bg-accent text-accent-fg font-semibold disabled:opacity-60">
        {busy?'Please wait…':enabled?'Send test notification':'Enable notifications'}
      </button>
      {enabled && <button disabled={busy} onClick={()=>change(true)} className="w-full min-h-12 rounded-xl border border-line font-semibold">Turn off notifications</button>}
      <p role="status">{notice}</p>
    </> : <p>Open this site in Chrome on Android to enable notifications.</p>}
  </section>;
}
