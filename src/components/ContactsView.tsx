import {authorizedFetch} from '../auth';
import {displayDate,indiaDay} from '../utils/delivery';
import type {BillInput} from '../utils/receipt';
import { useMemo, useState } from 'react';
import { ArrowLeft, MessageCircle, Phone, Plus, ReceiptText, Search, Trash2 } from 'lucide-react';
import { findContacts, makeBill, paise, recipient, rupees, type Contact, type Extra } from '../utils/bill';
import { formatPhoneDisplay } from '../utils/ledgerMath';

const box = 'rounded-2xl border border-line bg-surface p-4 sm:p-6';
const input = 'mt-2 h-[52px] w-full min-w-0 rounded-xl border border-line-strong bg-paper px-3 text-base text-ink focus:outline-2 focus:outline-accent';
const button = 'flex min-h-[50px] items-center justify-center gap-2 rounded-xl px-4 font-semibold';
const phones = (c:Contact)=>Array.from(new Set([c.phone,c.alternatePhone].filter((p):p is string=>!!p?.trim())));

export function ContactsView({records,backHome}:{records:Contact[];backHome:()=>void}) {
  const [query,setQuery]=useState('');
  const [selected,setSelected]=useState<Contact|'guest'|null>(null);
  const results=useMemo(()=>findContacts(records,query),[records,query]);
  if (selected) return <Bill done={backHome} person={selected==='guest'?undefined:selected} back={()=>setSelected(null)}/>;
  return <section className="mx-auto max-w-3xl px-4 py-6">
    <button className="min-h-11 flex items-center gap-2 text-accent" onClick={backHome}><ArrowLeft size={18}/>Customer</button>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-display text-3xl font-semibold">Make Bill</h1>
      <button className={button+' bg-accent text-accent-fg'} onClick={()=>{setSelected('guest');window.scrollTo(0,0);}}>
        <Plus size={19}/>Walk-in bill
      </button>
    </div>
    <p className="mt-2 text-sm text-ink-muted">Choose a customer or use Walk-in bill without a saved record.</p>
    <div className="relative mt-4">
      <Search size={20} className="absolute left-4 top-4 text-ink-muted"/>
      <input type="search" aria-label="Search contacts" placeholder="Name, phone or serial #" value={query}
        onChange={e=>setQuery(e.target.value)}
        className="h-[54px] w-full rounded-xl border border-line-strong bg-surface pl-12 pr-3 text-base focus:outline-accent"/>
    </div>
    <p className="my-4 text-ink-muted" role="status">
      {!records.length ? 'No saved contacts yet.'
        : !results.length ? 'No matches. Check the name, phone or serial number.'
        : query.trim() ? results.length + ' of ' + records.length + ' contacts'
        : results.length + (results.length === 1 ? ' contact' : ' contacts')}
    </p>
    <div className="space-y-3">
      {results.map(c=><article key={c.serialNumber} className={box+' [content-visibility:auto] [contain-intrinsic-size:auto_140px] sm:flex sm:items-center sm:justify-between gap-4'}>
        <div className="min-w-0">
          <span className="font-mono text-sm text-accent">#{c.serialNumber}</span>
          <h2 className="font-display text-xl font-semibold break-words">{c.name || 'Unnamed customer'}</h2>
          {phones(c).map(p=><a key={p} href={'tel:'+p.replace(/[^+0-9]/g,'')} className="flex min-h-[46px] items-center gap-2 font-mono text-lg text-accent break-all"><Phone size={17}/>{formatPhoneDisplay(p)}</a>)}
          {!phones(c).length && <p className="py-2 text-ink-muted">No saved phone</p>}
        </div>
        <button className={button+' mt-2 w-full shrink-0 bg-accent text-accent-fg sm:w-auto'} onClick={()=>{setSelected(c);window.scrollTo(0,0);}}><ReceiptText size={19}/>Make bill</button>
      </article>)}
    </div>
  </section>;
}

function Bill({person,back,done}:{person?:Contact;back:()=>void;done:()=>void}) {
  const numbers=person?phones(person):[];
  const [name,setName]=useState('');
  const [number,setNumber]=useState(numbers[0]||'');
  const [fee,setFee]=useState('');
  const [extras,setExtras]=useState<Extra[]>([]);
  const [copied,setCopied]=useState('');
  const [day]=useState(()=>indiaDay());
  const date=displayDate(day);
  const [pending,setPending]=useState<BillInput|null>(null);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  async function confirm(){
    if (!pending || saving) return;
    setSaving(true);setError('');
    try{
      const result=await authorizedFetch('/api/ledger',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'confirmBill',bill:pending})});
      if(!result.ok) throw Error();
      done();
    }catch{setError('Could not save this bill. Try confirming again.');setSaving(false)}
  }
  const bill=makeBill(person ?? {name},fee,extras,date);
  const to=recipient(number);
  const url=bill && to ? 'https://wa.me/'+to+'?text='+encodeURIComponent(bill.message) : '';
  const edit=(i:number, data:Partial<Extra>)=>setExtras(old=>old.map((x,j)=>j===i?{...x,...data}:x));
  if(pending) return <section className="mx-auto max-w-xl px-4 py-6">
    <div className={box+' space-y-4'}>
      <h1 className="font-display text-2xl font-semibold">Did you send this bill?</h1>
      <p>{pending.name||'Walk-in customer'} · +{pending.phone}</p>
      <strong className="block font-mono text-xl">{bill&&rupees(bill.total)}</strong>
      <p>Confirm after tapping Send in WhatsApp to add this bill to history.</p>
      {error&&<p role="alert" className="text-danger">{error}</p>}
      <button disabled={saving} className={button+' w-full bg-accent text-accent-fg'} onClick={confirm}>{saving?'Saving…':'Yes, sent'}</button>
      <button disabled={saving} className={button+' w-full border border-line-strong'} onClick={()=>{setPending(null);setError('')}}>Back to bill</button>
    </div>
  </section>;
  return <section className="mx-auto max-w-5xl px-4 py-4">
    <button onClick={back} className="flex min-h-[46px] items-center gap-2 font-semibold text-accent"><ArrowLeft size={18}/>Make Bill</button>
    <h1 className="mb-4 font-display text-3xl font-semibold">{person?'NaapKhata':'New bill'}</h1>
    <div className="grid items-start gap-4 md:grid-cols-2">
      <div className={box+' space-y-5'}>
        {person ? <h2 className="break-words text-xl font-semibold">{person.name} <span className="font-mono text-base text-accent">#{person.serialNumber}</span></h2> :
          <label className="block font-semibold">Customer name
            <input className={input} value={name} onChange={e=>setName(e.target.value)} maxLength={120} autoComplete="off"/>
          </label>}
        <label className="block font-semibold">Stitching fee (₹) *
          <input required inputMode="decimal" value={fee} onChange={e=>setFee(e.target.value)} className={input+' font-mono'} placeholder="0.00"/>
        </label>
        {fee && !paise(fee) && <p role="alert" className="text-danger">Enter a positive price with up to two decimal places.</p>}
        {extras.map((x,i)=><div key={i} className="border-t border-line pt-3">
          <div className="flex items-end gap-2">
            <label className="min-w-0 flex-1 font-semibold">Add-on
              <input maxLength={60} className={input} placeholder="e.g. Lining" value={x.label} onChange={e=>edit(i,{label:e.target.value})}/>
            </label>
            <label className="w-[34%] font-semibold">Price (₹)
              <input inputMode="decimal" className={input+' font-mono'} placeholder="0.00" value={x.price} onChange={e=>edit(i,{price:e.target.value})}/>
            </label>
            <button className="grid h-[52px] w-11 place-items-center text-danger" aria-label={'Remove add-on '+(i+1)} onClick={()=>setExtras(extras.filter((_,j)=>i!==j))}><Trash2 size={19}/></button>
          </div>
          {(x.price || x.label.trim()) && (!x.label.trim() || !paise(x.price)) && <p className="mt-2 text-sm text-danger">Enter the add-on name and price, or remove it.</p>}
        </div>)}
        <button className={button+' w-full border border-line-strong text-accent'} onClick={()=>setExtras([...extras,{label:'',price:''}])}><Plus size={19}/>Add extra</button>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-accent-tint p-4 font-bold text-accent-tint-text" aria-live="polite">
          Total <span className="font-mono text-xl">{bill?rupees(bill.total):'—'}</span>
        </div>
      </div>
      <div className={box+' space-y-4'}>
        <h2 className="font-display text-xl font-semibold">WhatsApp preview</h2>
        {bill?<div className="rounded-2xl border border-line bg-paper p-4 text-ink break-words">
          <h3 className="font-display text-xl font-semibold text-accent">{bill.heading}</h3>
          <p className="mt-5 text-sm text-ink-muted">{bill.reference}</p>
          {bill.customer && <p>For {bill.customer}</p>}
          <dl className="my-4 space-y-2">
            {bill.rows.map((row,i)=><div key={i} className="flex justify-between gap-2">
              <dt className="min-w-0">• {row.label}</dt>
              <dd className="font-mono tabular-nums">{row.price}</dd>
            </div>)}
          </dl>
          <div className="flex flex-wrap justify-between gap-2 border-t border-dashed border-line-strong pt-3 text-lg font-bold text-accent">
            Total <span className="font-mono">{rupees(bill.total)}</span>
          </div>
          <p className="mt-4 italic text-ink-muted">{bill.thanks}</p>
        </div>:<p className="text-ink-muted">Complete the prices to preview the bill.</p>}
        {numbers.length>1 && <div className="flex flex-wrap gap-2">{numbers.map(p=><button key={p} onClick={()=>setNumber(p)} className={button+' border border-line font-mono text-accent'}>{formatPhoneDisplay(p)}</button>)}</div>}
        <label className="block font-semibold">WhatsApp number
          <input className={input+' font-mono'} value={number} type="tel" onChange={e=>setNumber(e.target.value)} placeholder="+91 …"/>
        </label>
        <p className="text-sm text-ink-muted">{to?'To +'+to+' · Review and tap Send in WhatsApp.':'Enter a 10-digit Indian number or include the country code.'}</p>
        <a className={button+' w-full bg-[#12614a] text-white aria-disabled:opacity-50'} aria-disabled={!url} href={url||undefined} onClick={()=>{if(url){setPending({id:crypto.randomUUID(),name:person?.name??name,phone:to,serial:person?.serialNumber,date:day,fee,extras});window.scrollTo(0,0)}}} target="_blank" rel="noopener noreferrer"><MessageCircle size={20}/>Open WhatsApp</a>
        {bill && <button className={button+' w-full text-accent'} onClick={async()=>{try{await navigator.clipboard.writeText(bill.message);setCopied(bill.message);}catch{setCopied('error');}}}>{copied===bill.message?'Copied':copied==='error'?'Select the preview to copy':'Copy bill'}</button>}
      </div>
    </div>
  </section>;
}
