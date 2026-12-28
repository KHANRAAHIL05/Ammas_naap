import ChangePassword from './components/ChangePassword';
import {Finance} from './components/Finance';
import {OrderAlerts} from './components/OrderAlerts';
import type {Employee} from './utils/employees';
import type {Receipt} from './utils/receipt';
import {useReleaseCheck} from './hooks/useAutoRefresh';
import {Brand} from './components/Brand';
import { EmployeesView,CustomerList } from './components/EmployeesView';
import { KeyRound, ArrowLeft, ChevronRight,ClipboardList,Settings,BookUser,CalendarDays } from 'lucide-react';
import { OrdersView } from './components/OrdersView';
import { ContactsView } from './components/ContactsView';
import { auth } from './auth';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { SettingsView } from './components/SettingsView';
import { CameraScanView } from './components/CameraScanView';
import { EntryFormView } from './components/EntryFormView';
import { RecordDetailSheet } from './components/RecordDetailSheet';
import { CustomerHome } from './components/CustomerHome';
import { TopBar } from './components/TopBar';
import { useLedgerStore } from './hooks/useLedgerStore';
import type { AppTab, CustomerRecord, ScanExtractedData } from './types/ledger';
import { getNextSerialNumber } from './utils/ledgerMath';
import { applyTheme, loadSavedTheme, type AppThemeId } from './utils/themes';

export default function App({owner}:{owner:string}) {
  const [activeTab, setActiveTab] = useState<AppTab>(()=>{
    const tab=sessionStorage.getItem('resumeTab') as AppTab;
    sessionStorage.removeItem('resumeTab');
    return ['employees','calendar','directory','orders','records','more','settings'].includes(tab)?tab:'employees';
  });
  const [orderKey,setOrderKey]=useState(0);
  const [focusOrder,setFocusOrder]=useState<number>();
  const returnTab = useRef<AppTab>('records');
  const [selectedRecord, setSelectedRecord] = useState<CustomerRecord | null>(null);
  // These snapshots live only for the signed-in App instance.
  const [staffCache]=useState(()=>new Map<string,Employee[]>());
  const bills=useRef<Receipt[]|null>(null);
  const needsLedger=['directory','orders','new','contacts','settings'].includes(activeTab);
  const liveList=!selectedRecord && ['directory','orders'].includes(activeTab);
  const {
    records, ready, busy, error, refresh, dismiss,
    addRecord,
    updateRecord,
    deleteRecord,
  } = useLedgerStore(needsLedger,liveList);

  useReleaseCheck(activeTab,busy || !!selectedRecord || ['new','contacts','scan','finance','leave','password'].includes(activeTab));
  const [editingRecord, setEditingRecord] = useState<CustomerRecord | null>(null);
  const [suggestedSerial, setSuggestedSerial] = useState<number | null>(null);
  const [scanPrefill, setScanPrefill] = useState<ScanExtractedData | null>(null);
  const [theme, setTheme] = useState<AppThemeId>(()=>loadSavedTheme(owner));
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    applyTheme(theme,owner);
  }, [theme,owner]);

  const handleSelectTheme = useCallback((nextTheme: AppThemeId) => {
    setTheme(nextTheme);
  }, []);

  const nextSerial = useMemo(() => getNextSerialNumber(records), [records]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const [homeKey,setHomeKey]=useState(0);
  const handleNavigate = useCallback((tab: AppTab) => {
    setFocusOrder(undefined);
    if(tab==='employees') setHomeKey(n=>n+1);
    if (tab !== 'new') {
      setEditingRecord(null);
      setScanPrefill(null);
      setSuggestedSerial(null);
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleStartNew = useCallback((serialOverride?: number) => {
    setEditingRecord(null);
    setScanPrefill(null);
    setSuggestedSerial(typeof serialOverride === 'number' ? serialOverride : null);
    setActiveTab('new');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleEditRecord = useCallback((record: CustomerRecord) => {
    returnTab.current = activeTab;
    setEditingRecord(record);
    setScanPrefill(null);
    setSuggestedSerial(null);
    setActiveTab('new');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab]);

  const handleApplyScanToForm = useCallback((data: ScanExtractedData) => {
    setEditingRecord(null);
    setSuggestedSerial(null);
    setScanPrefill(data);
    setActiveTab('new');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleSaveEntry = useCallback(
    async (data: Omit<CustomerRecord, 'id' | 'createdAt' | 'updatedAt'>, editingId?: string) => {
      if (editingId) {
        if (!await updateRecord(editingId, data)) return;
        showToast(`Updated #${data.serialNumber} ${data.name}`);
      } else {
        if (!await addRecord(data)) return;
        showToast(`Saved #${data.serialNumber} ${data.name}`);
      }
      setEditingRecord(null);
      setScanPrefill(null);
      setSuggestedSerial(null);
      setActiveTab(editingId ? returnTab.current : 'records');
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [addRecord, updateRecord, showToast],
  );

  const handleDeleteRecord = useCallback(
    async (id: string) => {
      const target = records.find((r) => r.id === id);
      if (!await deleteRecord(id)) return;
      if (target) {
        showToast(`Deleted #${target.serialNumber} ${target.name}`);
      }
    },
    [deleteRecord, records, showToast],
  );

  const actionStyle = 'min-h-[48px] rounded-xl bg-accent text-accent-fg px-5 font-semibold';
  if(activeTab==='finance'||activeTab==='leave')return <Finance key={activeTab} policy={activeTab==='leave'} back={()=>{
    staffCache.clear();
    handleNavigate(activeTab==='leave'?'more':'employees');
  }}/>;
  const backToMore=['directory','orders','calendar','password'].includes(activeTab) &&
    <button className="mx-4 mt-3 min-h-12 inline-flex items-center gap-2 font-semibold text-accent" onClick={()=>handleNavigate('more')}><ArrowLeft size={20}/>Back to More</button>;
  if (needsLedger && !ready) return (
    <main className="mx-auto max-w-md p-6 mt-16 space-y-5 text-ink">
      {backToMore}<h1 className="font-display text-3xl"><Brand/></h1>
      {error && <p role="alert">{error}</p>}
      {error ? <div className="flex gap-4"><button className={actionStyle} onClick={refresh}>Try again</button><button onClick={() => auth.signOut({scope:'local'})}>Sign out</button></div> : <p>Loading records…</p>}
    </main>
  );

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col">
      <TopBar
        activeTab={activeTab}
        onNavigate={handleNavigate}
      >
        <OrderAlerts draft={['scan','contacts','new'].includes(activeTab)} records={liveList?records:undefined} open={serial=>{
          handleNavigate('orders');
          setFocusOrder(serial);setOrderKey(k=>k+1);
        }}/>
      </TopBar>

      <main className="flex-1 pb-24 lg:pb-12">
        {backToMore}
        {busy && ready && <div role="status" className="fixed inset-0 z-[110] grid place-items-center bg-black/25"><span className="bg-surface rounded-xl p-5">Syncing…</span></div>}
        {error && <div role="alert" className="fixed top-4 inset-x-4 z-[120] mx-auto max-w-lg bg-surface text-danger border rounded-2xl shadow-lg p-4">{error} <button className="min-h-[44px] px-3 font-bold" onClick={dismiss}>Dismiss</button></div>}
        {activeTab==='employees' && <EmployeesView cache={staffCache} key={homeKey}/>}
        {activeTab==='calendar' && <EmployeesView cache={staffCache} calendarOnly/>}
        {activeTab==='password' && <ChangePassword owner={owner}/>}
        {activeTab==='more' && <section className="mx-auto max-w-xl px-4 py-6 space-y-3">
          <h1 className="font-display font-semibold text-3xl">More</h1>
          <button className="min-h-12 rounded-xl px-5 font-semibold bg-accent text-accent-fg" onClick={()=>window.dispatchEvent(new Event('lock-now'))}>Lock app</button>
          {([
            ['directory','Customer list',BookUser],
            ['calendar','Employee calendar',CalendarDays],
            ['orders','Orders',ClipboardList],
            ['leave','Salary deductions & paid days',Settings],
            ['password','Change password',KeyRound]
          ] as const).map(([tab,label,Icon])=><button key={tab} onClick={()=>handleNavigate(tab)}
            className="flex w-full items-center gap-3 rounded-2xl bg-surface p-5 border border-line font-semibold">
            <Icon className="text-accent"/>{label}<ChevronRight className="ml-auto"/>
          </button>)}
        </section>}
        {activeTab === 'directory' && <div className="mx-auto max-w-6xl px-4 pt-4 flex items-center gap-4 flex-wrap">
          <button onClick={refresh} className="min-h-[44px] px-4 border border-line bg-surface rounded-xl font-semibold">Refresh records</button>
        </div>}
        {activeTab==='directory' && <CustomerList records={records} open={setSelectedRecord}/>}
        {activeTab==='records' && <CustomerHome cache={bills} make={()=>handleNavigate('contacts')} add={()=>handleStartNew()}/>}

        {activeTab === 'new' && (
          <EntryFormView
            key={editingRecord ? editingRecord.id+editingRecord.updatedAt : `new-${suggestedSerial ?? nextSerial}-${scanPrefill ? 'scan' : 'manual'}`}
            existingRecords={records}
            editingRecord={editingRecord}
            initialSerial={suggestedSerial ?? nextSerial}
            prefillFromScan={scanPrefill}
            onReload={latest=>{dismiss(); setEditingRecord(latest); window.scrollTo(0,0);}}
            onSave={handleSaveEntry}
            onCancel={() => handleNavigate(editingRecord ? returnTab.current : 'records')}
            onOpenScan={() => handleNavigate('scan')}
          />
        )}

        {activeTab === 'scan' && (
          <CameraScanView
            onApplyScanToForm={handleApplyScanToForm}
            onBackToRecords={() => handleNavigate('records')}
          />
        )}

        {activeTab === 'orders' && <OrdersView key={orderKey} serial={focusOrder} records={records} open={setSelectedRecord} refresh={refresh}
          save={async order=>{
            const ok=await updateRecord(order.id,order);
            if(ok) showToast('#'+order.serialNumber+(order.status==='Delivered'?' marked delivered':' rescheduled'));
            return ok;
          }} />}
        {activeTab === 'contacts' && <ContactsView records={records} backHome={()=>handleNavigate('records')}/>}
        {activeTab === 'settings' && (
          <SettingsView
            records={records}
            currentTheme={theme}
            onSelectTheme={handleSelectTheme}
            onNotify={showToast}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onNavigate={handleNavigate}
      />

      <RecordDetailSheet
        record={selectedRecord}
        onClose={() => setSelectedRecord(null)}
        onEdit={handleEditRecord}
        onDelete={handleDeleteRecord}
      />

      {/* Quiet feedback toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[76px] md:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-paper shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
