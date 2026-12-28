import { InstallApp } from './InstallApp';
import { auth } from '../auth';
import { useMemo } from 'react';
import { getHighestSerialNumber } from '../utils/ledgerMath';
import type { CustomerRecord } from '../types/ledger';
import type { AppThemeId } from '../utils/themes';
import { ThemePicker } from './ThemePicker';

interface SettingsViewProps {
  records: CustomerRecord[];
  currentTheme: AppThemeId;
  onSelectTheme: (theme: AppThemeId) => void;
  onNotify: (message: string) => void;
}

export function SettingsView({
  records,
  currentTheme,
  onSelectTheme,
  onNotify,
}: SettingsViewProps) {
  const highestSerial = useMemo(() => getHighestSerialNumber(records), [records]);

  return (
    <section className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8 pt-6 pb-10 space-y-8">
      <button type="button" className="float-right min-h-[48px] rounded-xl border border-line bg-surface px-4 text-accent font-semibold" onClick={async()=>{const {error}=await auth.signOut({scope:"local"});if(error) onNotify("Sign out failed. Check your connection.");}}>Sign out</button>
      <div>
        <h1 className="font-display text-[30px] sm:text-[36px] font-semibold tracking-tight text-ink">
          Settings
        </h1>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-ink-muted">
          <span className="tabular-nums">Currently at #{highestSerial}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{records.length} digital entries</span>
        </p>
      </div>

      <section className="rounded-2xl bg-surface border border-line p-5">
        <h2 className="text-xl font-display font-semibold">App lock</h2>
        <p className="my-3">Locks after 5 minutes of inactivity. Save your work before locking.</p>
        <button className="min-h-12 rounded-xl bg-accent text-accent-fg font-bold px-5" onClick={()=>window.dispatchEvent(new Event('lock-now'))}>Lock now</button>
      </section>
      <InstallApp />
      <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-ink">
          App Theme
        </h2>
        <p className="mt-1 mb-4 text-sm text-ink-muted">
          Pick a soft color theme that feels easiest to read on this phone.
        </p>
        <ThemePicker currentTheme={currentTheme} onSelectTheme={onSelectTheme} />
      </div>
    </section>
  );
}
