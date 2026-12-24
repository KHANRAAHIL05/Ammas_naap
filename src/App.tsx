import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { BooksView } from './components/BooksView';
import { CameraScanView } from './components/CameraScanView';
import { EntryFormView } from './components/EntryFormView';
import { RecordDetailSheet } from './components/RecordDetailSheet';
import { RecordsView } from './components/RecordsView';
import { TopBar } from './components/TopBar';
import { useLedgerStore } from './hooks/useLedgerStore';
import type { AppTab, CustomerRecord, ScanExtractedData } from './types/ledger';
import { getNextSerialNumber } from './utils/ledgerMath';
import { applyTheme, loadSavedTheme, type AppThemeId } from './utils/themes';

export default function App() {
  const {
    records,
    addRecord,
    updateRecord,
    deleteRecord,
    importRecords,
    clearAllRecords,
  } = useLedgerStore();

  const [activeTab, setActiveTab] = useState<AppTab>('records');
  const [selectedRecord, setSelectedRecord] = useState<CustomerRecord | null>(null);
  const [editingRecord, setEditingRecord] = useState<CustomerRecord | null>(null);
  const [suggestedSerial, setSuggestedSerial] = useState<number | null>(null);
  const [scanPrefill, setScanPrefill] = useState<ScanExtractedData | null>(null);
  const [theme, setTheme] = useState<AppThemeId>(loadSavedTheme);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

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

  const handleNavigate = useCallback((tab: AppTab) => {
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
    setEditingRecord(record);
    setScanPrefill(null);
    setSuggestedSerial(null);
    setActiveTab('new');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleApplyScanToForm = useCallback((data: ScanExtractedData) => {
    setEditingRecord(null);
    setSuggestedSerial(null);
    setScanPrefill(data);
    setActiveTab('new');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleSaveEntry = useCallback(
    (data: Omit<CustomerRecord, 'id' | 'createdAt' | 'updatedAt'>, editingId?: string) => {
      if (editingId) {
        updateRecord(editingId, data);
        showToast(`Updated #${data.serialNumber} ${data.name}`);
      } else {
        addRecord(data);
        showToast(`Saved #${data.serialNumber} ${data.name}`);
      }
      setEditingRecord(null);
      setScanPrefill(null);
      setSuggestedSerial(null);
      setActiveTab('records');
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [addRecord, updateRecord, showToast],
  );

  const handleDeleteRecord = useCallback(
    (id: string) => {
      const target = records.find((r) => r.id === id);
      deleteRecord(id);
      if (target) {
        showToast(`Deleted #${target.serialNumber} ${target.name}`);
      }
    },
    [deleteRecord, records, showToast],
  );

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col">
      <TopBar
        activeTab={activeTab}
        onNavigate={handleNavigate}
        onStartNew={() => handleStartNew()}
      />

      <main className="flex-1 pb-24 md:pb-12">
        {activeTab === 'records' && (
          <RecordsView
            records={records}
            currentTheme={theme}
            onSelectTheme={handleSelectTheme}
            onSelectRecord={setSelectedRecord}
            onStartNewWithSerial={(serial) => handleStartNew(serial)}
            onOpenScan={() => handleNavigate('scan')}
          />
        )}

        {activeTab === 'new' && (
          <EntryFormView
            key={editingRecord?.id ?? `new-${suggestedSerial ?? nextSerial}-${scanPrefill ? 'scan' : 'manual'}`}
            existingRecords={records}
            editingRecord={editingRecord}
            initialSerial={suggestedSerial ?? nextSerial}
            prefillFromScan={scanPrefill}
            onSave={handleSaveEntry}
            onCancel={() => handleNavigate('records')}
            onOpenScan={() => handleNavigate('scan')}
          />
        )}

        {activeTab === 'scan' && (
          <CameraScanView
            onApplyScanToForm={handleApplyScanToForm}
            onBackToRecords={() => handleNavigate('records')}
          />
        )}

        {activeTab === 'books' && (
          <BooksView
            records={records}
            currentTheme={theme}
            onSelectTheme={handleSelectTheme}
            onSelectRecord={setSelectedRecord}
            onStartNewWithSerial={(serial) => handleStartNew(serial)}
            onImportRecords={importRecords}
            onClearAll={clearAllRecords}
            onNotify={showToast}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onNavigate={handleNavigate}
        onStartNew={() => handleStartNew()}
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
