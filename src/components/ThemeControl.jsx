import { Monitor, Moon, Sun } from 'lucide-react';

export default function ThemeControl({ preference, setPreference, labels }) {
  const options = [
    { value: 'system', label: labels.systemTheme, icon: Monitor, title: labels.systemTheme || '跟随系统' },
    { value: 'light', label: labels.lightTheme, icon: Sun, title: labels.lightTheme || '亮色' },
    { value: 'dark', label: labels.darkTheme, icon: Moon, title: labels.darkTheme || '暗色' },
  ];

  return (
    <div className="theme-switch" aria-label={labels.appearance || '主题'} title={labels.appearance || '主题'}>
      {options.map(({ value, label, icon: Icon, title }) => (
        <button
          type="button"
          key={value}
          data-t={value}
          className={preference === value ? 'active' : ''}
          aria-pressed={preference === value}
          aria-label={label}
          title={title}
          onClick={() => setPreference(value)}
        >
          <Icon size={16} strokeWidth={1.9} />
        </button>
      ))}
    </div>
  );
}
