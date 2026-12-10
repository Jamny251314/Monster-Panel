import { useEffect, useRef, useState } from 'react';
import { Check, Monitor, Moon, Sun } from 'lucide-react';

export default function ThemeControl({ preference, setPreference, labels }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const options = [
    { value: 'light', label: labels.lightTheme, icon: Sun },
    { value: 'dark', label: labels.darkTheme, icon: Moon },
    { value: 'system', label: labels.systemTheme, icon: Monitor },
  ];
  const current = options.find((option) => option.value === preference) || options[2];
  const CurrentIcon = current.icon;

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div className="theme-control" ref={rootRef}>
      {open && (
        <div className="theme-menu" role="menu" aria-label={labels.appearance}>
          <div className="theme-menu-title">{labels.appearance}</div>
          {options.map(({ value, label, icon: Icon }) => (
            <button
              type="button"
              role="menuitemradio"
              aria-checked={preference === value}
              className={preference === value ? 'selected' : ''}
              key={value}
              onClick={() => {
                setPreference(value);
                setOpen(false);
              }}
            >
              <Icon size={16} strokeWidth={1.8} />
              <span>{label}</span>
              {preference === value && <Check size={14} />}
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        className="round-control"
        aria-label={`外观模式：${current.label}`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <CurrentIcon size={18} strokeWidth={1.8} />
      </button>
    </div>
  );
}
