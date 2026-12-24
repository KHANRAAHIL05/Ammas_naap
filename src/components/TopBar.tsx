import { Plus, ContactRound } from 'lucide-react';
import type { AppTab } from '../types/ledger';

interface TopBarProps {
  activeTab: AppTab;
  onNavigate: (tab: AppTab) => void;
  onStartNew: () => void;
}

export function TopBar({ activeTab, onNavigate, onStartNew }: TopBarProps) {
  const navLinks: Array<{ id: AppTab; label: string }> = [
    { id: 'records', label: 'Records' },
    { id: 'orders', label: 'Orders' },
    { id: 'contacts', label: 'Contacts', },
    { id: 'scan', label: 'Scan' },
    { id: 'settings', label: 'Settings' },
  ];

  return (
    <header className="sticky top-0 z-30 h-[52px] md:h-[64px] border-b border-line bg-paper/92 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('records')}
          className="font-display text-[22px] md:text-[24px] font-semibold tracking-tight text-ink whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-md"
        >
          Amma's Naap
        </button>

        {/* Zone 2: Clean single-line text nav links (desktop) */}
        <nav aria-label="Main navigation" className="hidden md:flex items-center gap-7">
          {navLinks.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm ${
                  isActive ? 'text-accent' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-accent"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action button (desktop) / quiet quick action (mobile avoids duplicating footer New Entry) */}
        <button
          type="button"
          onClick={onStartNew}
          className="hidden md:inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-medium text-accent-fg shadow-xs transition-colors hover:bg-accent-dark active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          <Plus className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
          <span>New Entry</span>
        </button>

        <button type="button" onClick={()=>onNavigate('contacts')}
          aria-current={activeTab==='contacts'?'page':undefined}
          className="md:hidden flex min-h-[44px] items-center gap-1 text-sm font-bold text-accent">
          <ContactRound size={18}/> Contacts
        </button>
      </div>
    </header>
  );
}
