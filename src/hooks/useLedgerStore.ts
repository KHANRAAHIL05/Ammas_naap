import {useAutoRefresh} from './useAutoRefresh';
import { authorizedFetch,readLedger } from '../auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CustomerRecord } from '../types/ledger';
import { STORAGE_KEY, normalizeImportedRecords } from '../utils/ledgerMath';

type Entry = Omit<CustomerRecord,'id'|'createdAt'|'updatedAt'>;
class Conflict extends Error {}
async function request<T>(action:string, data:object = {}): Promise<T> {
  const response = action==="list"?await readLedger({action}):await authorizedFetch('/api/ledger', {
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...data}),
  });
  const result = await response.json().catch(()=>null);
  if(response.status===409) throw new Conflict(result?.error || 'Record conflict.');
  if (!response.ok || !result) throw new Error(result?.error || 'Records service unavailable (HTTP ' + response.status + '). Try refreshing the app.');
  return result;
}

export function useLedgerStore(enabled:boolean,live:boolean) {
  const generation=useRef(0);
  const syncing=useRef(false);
  const [syncError,setSyncError]=useState('');
  const [records,setRecords] = useState<CustomerRecord[]>([]);
  const [ready,setReady] = useState(false);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const running = useRef(false);
  const [legacy,setLegacy] = useState(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (!Array.isArray(raw)) return null;
      if (localStorage.getItem(STORAGE_KEY + '_copied') === 'yes') return [];
      const actual = raw.filter(r=>!String(r?.id).startsWith('seed-'));
      const normalized = normalizeImportedRecords(actual);
      return normalized.length === actual.length ? normalized : null;
    } catch { return null; }
  });
  const load = useCallback(async () => {
    const list = await request<CustomerRecord[]>('list');
    if (!Array.isArray(list)) throw new Error('Invalid server response.');
    setRecords(list);
    setReady(true);
  },[]);
  const run = useCallback(async (work:()=>Promise<void>) => {
    if (running.current) return false;
    generation.current++;
    setSyncError('');
    running.current = true;
    setBusy(true);
    setError('');
    try { await work(); return true; }
    catch (e) {
      if (e instanceof Conflict) {
        try { await load(); }
        catch { setError('Could not reload the latest records. Check your connection and retry.'); return false; }
      }
      setError(e instanceof Error ? e.message : 'Connection failed.');
      return false;
    } finally { running.current=false; setBusy(false); }
  },[load]);
  const refresh = useCallback(()=>run(load),[run,load]);
  const poll=useCallback(async()=>{
    if(running.current || syncing.current || document.querySelector('main form'))return;
    const id=generation.current;
    syncing.current=true;
    try{
      const list=await request<CustomerRecord[]>('list');
      if(id!==generation.current || document.querySelector('main form'))return;
      if(!Array.isArray(list))throw Error();
      setRecords(list);
      setSyncError('');
    }catch{
      if(id===generation.current)setSyncError('Records may be out of date. Retrying automatically.');
    }finally{syncing.current=false}
  },[]);
  const previouslyReady=useRef(false);
  useEffect(()=>{
    const entering=previouslyReady.current;
    previouslyReady.current=ready;
    if(!live || !ready)return;
    if(entering)void poll();
    return ()=>{generation.current++};
  },[live,poll,ready]);
  useEffect(()=>{if(enabled && !ready)void refresh()},[enabled,ready,refresh]);
  useAutoRefresh(()=>{if(!ready)void refresh();else void poll()},enabled && (!ready || live));
  const save = (record:Entry,id?:string) => run(async()=>{
    const updatedAt = records.find(r=>r.id===id)?.updatedAt;
    const saved = await request<CustomerRecord>(id?'edit':'add',{record,id,updatedAt});
    setRecords(prev=>[saved,...prev.filter(r=>r.id!==saved.id)].sort((a,b)=>b.serialNumber-a.serialNumber));
  });
  const restore = async (items:CustomerRecord[]) => {
    const expected = Object.fromEntries(records.map(r=>[r.id,r.updatedAt]));
    await request('restore',{items,expected});
    await load();
  };
  return {
    records,ready,busy,error:error || (live?syncError:""),refresh,legacy,
    dismiss:()=>{setError('');setSyncError('')},
    addRecord:(input:Entry)=>save(input),
    updateRecord:(id:string,input:Entry)=>save(input,id),
    deleteRecord:(id:string)=>run(async()=>{
      await request('delete',{id,updatedAt:records.find(r=>r.id===id)?.updatedAt});
      setRecords(prev=>prev.filter(r=>r.id!==id));
    }),
    importRecords:(incoming:CustomerRecord[],mode:'merge'|'replace')=>run(async()=>{
      if (mode==='replace') return restore(incoming);
      const map = new Map(records.map(r=>[r.serialNumber,r]));
      for (const item of incoming) map.set(item.serialNumber,item);
      await restore([...map.values()]);
    }),
    migrate:()=>run(async()=>{
      if (!legacy?.length) return;
      const used = new Set(records.map(r=>r.serialNumber));
      const overlap = legacy.filter(r=>used.has(r.serialNumber));
      const missing = legacy.filter(r=>!used.has(r.serialNumber));
      if (!missing.length) return;
      await restore([...records,...missing]);
      setLegacy(overlap);
      if (!overlap.length) {
        try { localStorage.setItem(STORAGE_KEY + '_copied','yes'); } catch { /* original remains */ }
      }
    }),
    clearAllRecords:()=>run(()=>restore([])),
  };
}
