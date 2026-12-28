import {useEffect,useRef} from 'react';

export function useAutoRefresh(refresh:()=>void, enabled=true, interval=5000){
  const latest=useRef(refresh);
  useEffect(()=>{latest.current=refresh});
  useEffect(()=>{
    if(!enabled)return;
    let last=-Infinity;
    const check=()=>{
      if(document.hidden || !navigator.onLine || Date.now()-last<800)return;
      last=Date.now();
      latest.current();
    };
    const timer=setInterval(check,interval);
    document.addEventListener('visibilitychange',check);
    window.addEventListener('focus',check);
    window.addEventListener('online',check);
    window.addEventListener('pageshow',check);
    return ()=>{
      clearInterval(timer);
      document.removeEventListener('visibilitychange',check);
      window.removeEventListener('focus',check);
      window.removeEventListener('online',check);
      window.removeEventListener('pageshow',check);
    };
  },[enabled,interval]);
}

// A release check never replaces a draft, a scan, or a pending save.
export function useReleaseCheck(tab:string,blocked:boolean){
  const pending=useRef(false);
  const current=import.meta.env.VITE_RELEASE;
  const state=useRef({tab,blocked});
  useEffect(()=>{state.current={tab,blocked}});
  useAutoRefresh(async()=>{
    if(pending.current)return;
    pending.current=true;
    try{
      const response=await fetch('/release.json',{cache:'no-store',signal:AbortSignal.timeout(8000)});
      if(!response.ok || response.redirected)return;
      const {release}=await response.json();
      if(typeof release!=='string' || !release || release===current || document.hidden)return;
      const screen=state.current;
      if(screen.blocked || document.querySelector('main form, [aria-busy="true"], [data-hold-release="true"], dialog[open], [role="dialog"]:not(dialog), details[open], input:focus, textarea:focus, select:focus'))return;
      if(sessionStorage.getItem('lastReleaseCheck')===release)return;
      sessionStorage.setItem('lastReleaseCheck',release);
      sessionStorage.setItem('resumeTab',screen.tab);
      location.reload();
    }catch{/* Keep the working version while offline. */}
    finally{pending.current=false}
  },import.meta.env.PROD);
}
