import { ClipboardList, BookOpen, Camera, Settings, PlusCircle } from 'lucide-react';
import type { AppTab } from '../types/ledger';

interface BottomNavProps {
  activeTab: AppTab;
  onNavigate: (tab: AppTab) => void;
  onStartNew: () => void;
}

export function BottomNav({ activeTab, onNavigate, onStartNew }: BottomNavProps) {
  const tabs: Array<{
    id: AppTab;
    label: string;
    icon: typeof BookOpen;
    action: () => void;
  }> = [
    { id: 'records', label: 'Records', icon: BookOpen, action: () => onNavigate('records') },
    { id: 'orders', label: 'Orders', icon: ClipboardList, action: () => onNavigate('orders') },
    { id: 'new', label: 'New Entry', icon: PlusCircle, action: onStartNew },
    { id: 'scan', label: 'Scan', icon: Camera, action: () => onNavigate('scan') },
    { id: 'settings', label: 'Settings', icon: Settings, action: () => onNavigate('settings') },
  ];

  return (
    <nav
      aria-label="Mobile footer navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-line bg-surface/95 backdrop-blur-md pb-safe"
    >
      <div className="grid grid-cols-5 h-[58px] items-center">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={tab.action}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex h-full min-h-[48px] flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent ${
                isActive ? 'text-accent' : 'text-ink-muted'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/2 -translate-x-1/2 h-[2.5px] w-10 rounded-b-full bg-accent"
                />
              )}
              <Icon
                className="h-[21px] w-[21px]"
                strokeWidth={isActive ? 2.25 : 1.75}
                aria-hidden="true"
              />
              <span
                className={`text-[11px] leading-tight tracking-tight whitespace-nowrap ${
                  isActive ? 'font-semibold' : 'font-medium'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
