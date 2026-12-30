import { useEffect, useRef, useState } from 'react';
import { Palette, Check } from 'lucide-react';

export const THEMES = [
  { id: 'volt', name: 'Volt Arena', swatch: '#9bdc22', bg: '#0b0d0a' },
  { id: 'crimson', name: 'Crimson Arena', swatch: '#ef2d2d', bg: '#0d0909' },
  { id: 'gold', name: 'Imperial Gold', swatch: '#d99a14', bg: '#0d0b07' },
];

export function applyTheme(id) {
  const theme = THEMES.find((t) => t.id === id) || THEMES[0];
  document.documentElement.dataset.theme = theme.id;
  try { localStorage.setItem('cc-theme', theme.id); } catch { /* private mode */ }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme.bg);
  return theme.id;
}

export function currentTheme() {
  return document.documentElement.dataset.theme || 'volt';
}

/** Arena theme picker — recolours the whole app instantly, remembers the choice. */
export default function ThemeSwitcher({ className = '' }) {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState(currentTheme);
  const ref = useRef(null);

  useEffect(() => {
    const onClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const pick = (id) => { setTheme(applyTheme(id)); setOpen(false); };

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Change arena theme"
        aria-haspopup="menu"
        aria-expanded={open}
        className="p-2 rounded-lg text-gray-300 hover:text-white hover:bg-slate-800/60 border border-transparent hover:border-slate-700 transition-colors cursor-pointer"
      >
        <Palette className="h-5 w-5" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-52 glass rounded-2xl shadow-2xl p-1.5 z-[60]">
          <p className="px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">Arena theme</p>
          {THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              role="menuitemradio"
              aria-checked={theme === t.id}
              onClick={() => pick(t.id)}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-gray-200 hover:bg-slate-800/70 transition-colors cursor-pointer"
            >
              <span
                className="h-5 w-5 shrink-0 rounded-md border border-white/15"
                style={{ background: `linear-gradient(135deg, ${t.swatch} 55%, ${t.bg} 55%)` }}
              />
              <span className="flex-1 text-left">{t.name}</span>
              {theme === t.id && <Check className="h-4 w-4 text-indigo-400" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
