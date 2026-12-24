import { createClient } from '@supabase/supabase-js';
import { authUrl, publishableKey } from './authConfig';

export const auth = createClient(authUrl, publishableKey).auth;

export async function authorizedFetch(url: '/api/ledger' | '/api/scan', options: RequestInit) {
  const {data, error} = await auth.getSession();
  if (error || !data.session) throw new Error('Please sign in again.');
  const headers = new Headers(options.headers);
  headers.set('Authorization', 'Bearer ' + data.session.access_token);
  const response = await fetch(url, {...options, headers, cache:'no-store'});
  if (response.status === 401 && response.headers.has('X-Ledger-Session')) {
    await auth.signOut({scope:'local'});
  }
  return response;
}
