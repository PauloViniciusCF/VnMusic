import { Heart, Home, Library, Search } from 'lucide-react';
import type { View } from '../../types';

interface MobileNavProps {
  view: View;
  onNavigate: (view: View) => void;
}

const ITEMS = [
  { key: 'home', label: 'Início', icon: Home },
  { key: 'search', label: 'Procurar', icon: Search },
  { key: 'library', label: 'Biblioteca', icon: Library },
  { key: 'liked', label: 'Curtidas', icon: Heart },
] as const;

export function MobileNav({ view, onNavigate }: MobileNavProps) {
  return (
    <nav className="safe-bottom flex shrink-0 items-stretch justify-around border-t border-white/[0.06] bg-surface-950/95 px-1.5 pt-1.5 backdrop-blur-xl md:hidden">
      {ITEMS.map((item) => {
        const active = view.type === item.key;
        const Icon = item.icon;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onNavigate({ type: item.key })}
            className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-lg py-1 text-[10px] font-medium transition ${
              active ? 'text-blue-400' : 'text-slate-500 hover:text-slate-300'
            }`}
            aria-current={active ? 'page' : undefined}
          >
            <Icon className="h-5 w-5" fill={active && item.key === 'home' ? 'currentColor' : 'none'} />
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}
