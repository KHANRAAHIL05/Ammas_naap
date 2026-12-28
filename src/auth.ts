import { createClient } from '@supabase/supabase-js';
import { authUrl, publishableKey } from './authConfig';

export const auth = createClient(authUrl, publishableKey).auth;

let access:{owner:string;ticket:string}|undefined;
export function setUnlock(owner?:string,ticket?:string){
  access=owner&&ticket?{owner,ticket}:undefined;
}
export async function authorizedFetch(url: '/api/ledger' | '/api/scan', options: RequestInit) {
  const active=access;
  const {data, error} = await auth.getSession();
  if (error || !data.session) throw new Error('Please sign in again.');
  const headers = new Headers(options.headers);
  if(active!==access || (active && active.owner!==data.session.user.id))throw Error('Account changed. Open the app again.');
  if(active)headers.set('X-App-Unlock',active.ticket);
  headers.set('Authorization', 'Bearer ' + data.session.access_token);
  const response = await fetch(url, {...options, headers, cache:'no-store'});
  if(response.status===423 && active && active===access)window.dispatchEvent(new Event('app-locked'));
  if (response.status === 401 && response.headers.has('X-Ledger-Session')) {
    await auth.signOut({scope:'local'});
  }
  return response;
}

// Retry only idempotent list reads. A failed payment response may already have committed.
export async function readLedger(body:object){
  const read=()=>authorizedFetch('/api/ledger',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
    signal:AbortSignal.timeout(12000)
  });
  try{
    const response=await read();
    if(![502,503,504].includes(response.status))return response;
  }catch(error){
    if(!(error instanceof TypeError || (error instanceof DOMException && error.name==='TimeoutError')))throw error;
  }
  await new Promise(resolve=>setTimeout(resolve,600));
  return read();
}
