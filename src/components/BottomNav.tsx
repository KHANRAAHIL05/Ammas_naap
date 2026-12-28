import {Brand} from './Brand';
import { UsersRound, ScanLine, BookUser, Menu, CircleUserRound, ChartNoAxesCombined } from 'lucide-react';
import type { AppTab } from '../types/ledger';

const tabs=[
  {id:'employees',label:'Employees',icon:UsersRound},
  {id:'scan',label:'Scan',icon:ScanLine},
  {id:'records',label:'Customer',icon:BookUser},
  {id:'settings',label:'Account',icon:CircleUserRound},
  {id:'more',label:'More',icon:Menu}
] as const;

interface Props { activeTab:AppTab; onNavigate:(tab:AppTab)=>void }
function Tabs({activeTab,onNavigate}:Props){
  const current=['new','contacts'].includes(activeTab)?'records':['orders','leave','directory','calendar','password'].includes(activeTab)?'more':activeTab;
  return tabs.map(({id,label,icon:Icon})=><button key={id} type="button" onClick={()=>onNavigate(id)}
    aria-current={current===id?'page':undefined}
    className="relative flex flex-col lg:flex-row gap-1 lg:gap-2 items-center justify-center min-h-14 text-xs lg:text-sm font-semibold text-ink-muted aria-current:text-accent aria-current:font-bold">
    {current===id && <span className="absolute top-0 lg:top-auto lg:bottom-0 rounded-full w-10 h-1 bg-accent"/>}
    <Icon size={22}/>{label}
  </button>);
}
export function BottomNav(props:Props){
  return <nav aria-label="Mobile footer navigation" className="fixed inset-x-0 bottom-0 z-40 lg:hidden grid grid-cols-5 border-t border-line bg-surface pb-safe"><Tabs {...props}/></nav>;
}
export function TopBar(props:Props & {children:React.ReactNode}){
  return <header className="sticky top-0 z-30 bg-paper border-b border-line">
    <div className="mx-auto max-w-6xl px-4 flex justify-between items-center min-h-14">
      <button className="min-h-12 font-display text-2xl font-semibold" onClick={()=>props.onNavigate('employees')}><Brand/></button>
      <nav className="hidden lg:flex gap-6" aria-label="Main navigation"><Tabs {...props}/></nav>
      <div className="flex items-center gap-2">{props.children}
      <button aria-label="Switch to Finance dashboard" title="Finance" onClick={()=>props.onNavigate('finance')} className="h-11 w-11 rounded-full bg-accent-tint text-accent grid place-items-center"><ChartNoAxesCombined size={24}/></button></div>
    </div>
  </header>;
}
