import {useEffect,useRef} from 'react';

export function useAutoRefresh(refresh:()=>void, enabled=true, interval=30000){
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

// Only run on the idle home screen. Cancel if the user starts working.
export function useReleaseCheck(idle:boolean){
  const pending=useRef<AbortController|null>(null);
  useEffect(()=>()=>pending.current?.abort(),[idle]);
  useAutoRefresh(async()=>{
    const selector='script[type="module"][src^="/assets/index-"]';
    const current=document.querySelector(selector)?.getAttribute('src');
    if(!current || sessionStorage.getItem('lastReleaseCheck')===current)return;
    const controller=new AbortController();
    pending.current?.abort();
    pending.current=controller;
    try{
      const response=await fetch('/',{cache:'no-store',signal:controller.signal});
      if(!response.ok || response.redirected)return;
      const html=new DOMParser().parseFromString(await response.text(),'text/html');
      const next=html.querySelector(selector)?.getAttribute('src');
      if(next && next!==current && !controller.signal.aborted && !document.hidden){
        sessionStorage.setItem('lastReleaseCheck',current);
        location.reload();
      }
    }catch{/* Keep the working version when offline. */}
  },idle && import.meta.env.PROD,120000);
}
