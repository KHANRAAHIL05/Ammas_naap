import { useCallback, useEffect, useState } from 'react';
import type { CustomerRecord } from '../types/ledger';
import { STORAGE_KEY } from '../utils/ledgerMath';

function loadInitialRecords(): CustomerRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      // Remove any legacy pre-added sample records while keeping real user entries intact
      return parsed.filter(
        (rec): rec is CustomerRecord =>
          Boolean(rec && typeof rec === 'object' && !(typeof rec.id === 'string' && rec.id.startsWith('seed-'))),
      );
    }
    return [];
  } catch {
    return [];
  }
}

export function useLedgerStore() {
  const [records, setRecords] = useState<CustomerRecord[]>(loadInitialRecords);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch (err) {
      console.error('Could not save records to local storage:', err);
    }
  }, [records]);

  const addRecord = useCallback((input: Omit<CustomerRecord, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    const newRecord: CustomerRecord = {
      ...input,
      id: `rec-${input.serialNumber}-${Date.now()}`,
      createdAt: now,
      updatedAt: now,
    };
    setRecords((prev) => [newRecord, ...prev].sort((a, b) => b.serialNumber - a.serialNumber));
    return newRecord;
  }, []);

  const updateRecord = useCallback(
    (id: string, input: Omit<CustomerRecord, 'id' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      let updated: CustomerRecord | null = null;
      setRecords((prev) =>
        prev
          .map((rec) => {
            if (rec.id !== id) return rec;
            updated = { ...rec, ...input, updatedAt: now };
            return updated;
          })
          .sort((a, b) => b.serialNumber - a.serialNumber),
      );
      return updated;
    },
    [],
  );

  const deleteRecord = useCallback((id: string) => {
    setRecords((prev) => prev.filter((rec) => rec.id !== id));
  }, []);

  const importRecords = useCallback((incoming: CustomerRecord[], mode: 'merge' | 'replace') => {
    setRecords((prev) => {
      if (mode === 'replace') {
        return [...incoming].sort((a, b) => b.serialNumber - a.serialNumber);
      }
      const bySerial = new Map<number, CustomerRecord>();
      for (const rec of prev) {
        bySerial.set(rec.serialNumber, rec);
      }
      for (const rec of incoming) {
        bySerial.set(rec.serialNumber, rec);
      }
      return Array.from(bySerial.values()).sort((a, b) => b.serialNumber - a.serialNumber);
    });
  }, []);

  const clearAllRecords = useCallback(() => {
    setRecords([]);
  }, []);

  return {
    records,
    addRecord,
    updateRecord,
    deleteRecord,
    importRecords,
    clearAllRecords,
  };
}
