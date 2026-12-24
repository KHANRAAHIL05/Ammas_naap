import { useSyncExternalStore } from 'react';
import { Download } from 'lucide-react';

interface InstallEvent extends Event {
  prompt(): Promise<unknown>;
}
let pending: InstallEvent | null = null;
const standalone = window.matchMedia('(display-mode: standalone)');
let installed = standalone.matches;
const listeners = new Set<()=>void>();
function notify() { listeners.forEach(fn=>fn()); }
function subscribe(fn:()=>void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

// Capture the event before the user signs in or navigates to Settings.
window.addEventListener('beforeinstallprompt', event=>{
  pending = event as InstallEvent;
  installed = false;
  notify();
});
window.addEventListener('appinstalled',()=>{
  installed = true;
  pending = null;
  notify();
});
standalone.addEventListener('change',()=>notify());

export function InstallApp() {
  const state = useSyncExternalStore(subscribe,()=>installed || standalone.matches ? 'installed' : pending ? 'ready' : 'manual');
  if (state === 'installed') return null;
  if (state === 'manual' && !/Android/i.test(navigator.userAgent)) return null;
  async function install() {
    const prompt = pending;
    if (!prompt) return;
    pending = null;
    try { await prompt.prompt(); } catch { /* Show manual Chrome instructions below. */ }
    notify();
  }
  return <section className="rounded-2xl border border-line bg-surface p-5">
    <h2 className="font-display text-lg font-semibold">Amma’s Naap on your home screen</h2>
    {state==='ready' ?
      <button type="button" onClick={install} className="mt-4 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-accent font-semibold text-accent-fg">
        <Download size={20}/>Install app
      </button> :
      <p className="mt-2 text-ink-muted">In Chrome, tap ⋮ → Add to Home screen → Install.</p>}
  </section>;
}
