import { Check } from 'lucide-react';
import { APP_THEMES, type AppThemeId } from '../utils/themes';

interface ThemePickerProps {
  currentTheme: AppThemeId;
  onSelectTheme: (theme: AppThemeId) => void;
  compact?: boolean;
}

export function ThemePicker({ currentTheme, onSelectTheme, compact = false }: ThemePickerProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Choose app color theme"
      className={compact ? 'grid grid-cols-2 gap-2 sm:grid-cols-5' : 'grid grid-cols-2 gap-2.5 sm:grid-cols-5'}
    >
      {APP_THEMES.map((theme) => {
        const isActive = currentTheme === theme.id;
        return (
          <button
            key={theme.id}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => onSelectTheme(theme.id)}
            className={`flex min-h-[56px] flex-row sm:flex-col items-center justify-center gap-2 rounded-xl border px-2 py-2.5 text-sm font-semibold transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              isActive
                ? 'border-accent bg-accent-tint text-accent-tint-text'
                : 'border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink'
            }`}
          >
            <span
              className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-black/15"
              style={{
                background: `linear-gradient(135deg, ${theme.swatchBg} 45%, ${theme.swatchAccent} 45%)`,
              }}
              aria-hidden="true"
            >
              {isActive && (
                <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-white text-[#1C2B27] shadow-xs">
                  <Check className="h-2.5 w-2.5" strokeWidth={3} />
                </span>
              )}
            </span>
            <span className="whitespace-nowrap">{theme.label}</span>
          </button>
        );
      })}
    </div>
  );
}
