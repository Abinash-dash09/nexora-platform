import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';

export interface OverviewLocationOption {
  id: string;
  name: string;
  city: string;
  country?: string;
  employeeCount?: number;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function shiftIsoDate(isoDate: string, days: number): string {
  const dt = new Date(`${isoDate}T00:00:00.000Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function formatDisplayDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return `${d} ${MONTH_SHORT[m - 1]} ${y}`;
}

interface LocationDropdownProps {
  locations: OverviewLocationOption[];
  value: string;
  onChange: (locationId: string) => void;
  totalEmployeesAll?: number;
}

export const LocationDropdown: React.FC<LocationDropdownProps> = ({
  locations,
  value,
  onChange,
  totalEmployeesAll,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const selected = locations.find((l) => l.id === value);
  const label = selected ? selected.name : 'All Locations';
  const sumAll =
    totalEmployeesAll ?? locations.reduce((acc, l) => acc + (l.employeeCount ?? 0), 0);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`nexora-btn-secondary text-xs py-1.5 px-3 ${
          value ? 'border-[#F97316] ring-1 ring-[#F97316]/30' : ''
        }`}
      >
        <MapPin className="w-3.5 h-3.5 text-[#F97316]" />
        <span>{label}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 opacity-70 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Select location"
          className="nx-popover absolute right-0 mt-2 w-64 p-1.5 z-40"
        >
          <button
            type="button"
            role="option"
            aria-selected={!value}
            onClick={() => {
              onChange('');
              setOpen(false);
            }}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs transition-colors ${
              !value
                ? 'bg-[#F97316]/15 text-[#EA580C] dark:text-[#FB923C] font-semibold'
                : 'hover:bg-[#FFF7ED] dark:hover:bg-white/5 text-left'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Check className={`w-3.5 h-3.5 shrink-0 ${!value ? 'opacity-100' : 'opacity-0'}`} />
              <span className="truncate">All Locations</span>
            </span>
            {sumAll > 0 && (
              <span className="text-[10px] font-medium opacity-70 tabular-nums">{sumAll}</span>
            )}
          </button>

          {locations.length > 0 && (
            <div className="my-1 border-t border-[#FDE6D2] dark:border-white/10" />
          )}

          <div className="max-h-60 overflow-y-auto space-y-0.5">
            {locations.map((loc) => {
              const isSelected = loc.id === value;
              return (
                <button
                  key={loc.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(loc.id);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs transition-colors ${
                    isSelected
                      ? 'bg-[#F97316]/15 text-[#EA580C] dark:text-[#FB923C] font-semibold'
                      : 'hover:bg-[#FFF7ED] dark:hover:bg-white/5 text-left'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Check
                      className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'opacity-100' : 'opacity-0'}`}
                    />
                    <span className="min-w-0">
                      <span className="block truncate">{loc.name}</span>
                      <span className="block text-[10px] font-normal opacity-65 truncate">
                        {loc.city}
                        {loc.country ? `, ${loc.country}` : ''}
                      </span>
                    </span>
                  </span>
                  {typeof loc.employeeCount === 'number' && (
                    <span className="text-[10px] font-medium opacity-70 tabular-nums shrink-0">
                      {loc.employeeCount}
                    </span>
                  )}
                </button>
              );
            })}
            {locations.length === 0 && (
              <p className="px-3 py-2 text-xs text-slate-400">No locations available</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface DateCalendarDropdownProps {
  value: string;
  onChange: (isoDate: string) => void;
}

export const DateCalendarDropdown: React.FC<DateCalendarDropdownProps> = ({ value, onChange }) => {
  const todayIso = getTodayIso();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const initialParts = value.split('-').map(Number);
  const [viewYear, setViewYear] = useState(initialParts[0] || new Date().getUTCFullYear());
  const [viewMonth, setViewMonth] = useState((initialParts[1] || new Date().getUTCMonth() + 1) - 1);

  useEffect(() => {
    const [y, m] = value.split('-').map(Number);
    if (y && m) {
      setViewYear(y);
      setViewMonth(m - 1);
    }
  }, [value, open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(Date.UTC(viewYear, viewMonth, 1));
    const startWeekday = firstDay.getUTCDay();
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const cells: Array<{ iso: string; day: number; inMonth: boolean }> = [];

    const prevMonthDays = new Date(Date.UTC(viewYear, viewMonth, 0)).getUTCDate();
    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = new Date(Date.UTC(viewYear, viewMonth - 1, prevMonthDays - i));
      cells.push({ iso: d.toISOString().slice(0, 10), day: d.getUTCDate(), inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(Date.UTC(viewYear, viewMonth, day));
      cells.push({ iso: d.toISOString().slice(0, 10), day, inMonth: true });
    }
    const remaining = 42 - cells.length;
    for (let day = 1; day <= remaining; day++) {
      const d = new Date(Date.UTC(viewYear, viewMonth + 1, day));
      cells.push({ iso: d.toISOString().slice(0, 10), day, inMonth: false });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const pickDate = (iso: string) => {
    onChange(iso);
    setOpen(false);
  };

  const presets = [
    { label: 'Today', iso: todayIso },
    { label: 'Yesterday', iso: shiftIsoDate(todayIso, -1) },
    { label: '7d ago', iso: shiftIsoDate(todayIso, -7) },
  ];

  const isNonDefault = value !== todayIso;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`nexora-btn-secondary text-xs py-1.5 px-3 ${
          isNonDefault ? 'border-[#F97316] ring-1 ring-[#F97316]/30' : ''
        }`}
      >
        <Calendar className="w-3.5 h-3.5 text-[#F97316]" />
        <span>{formatDisplayDate(value)}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 opacity-70 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Select date"
          className="nx-popover absolute right-0 mt-2 w-[272px] p-3 z-40"
        >
          {/* Month Header */}
          <div className="flex items-center justify-between mb-2.5">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="Previous month"
              className="p-1.5 rounded-lg hover:bg-[#FFF7ED] dark:hover:bg-white/10 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-semibold tracking-tight">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Next month"
              className="p-1.5 rounded-lg hover:bg-[#FFF7ED] dark:hover:bg-white/10 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 gap-0.5 mb-1">
            {WEEKDAYS.map((wd) => (
              <div
                key={wd}
                className="text-center text-[10px] font-semibold text-slate-400 py-1"
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Day Grid */}
          <div className="grid grid-cols-7 gap-0.5">
            {calendarCells.map((cell) => {
              const isSelected = cell.iso === value;
              const isToday = cell.iso === todayIso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => pickDate(cell.iso)}
                  aria-label={formatDisplayDate(cell.iso)}
                  aria-pressed={isSelected}
                  className={`h-8 rounded-lg text-[11px] font-medium transition-all tabular-nums ${
                    isSelected
                      ? 'bg-[#F97316] text-white shadow-sm shadow-[#F97316]/40 font-semibold'
                      : isToday
                        ? 'border border-[#F97316]/60 text-[#EA580C] dark:text-[#FB923C] hover:bg-[#FFF7ED] dark:hover:bg-white/10'
                        : cell.inMonth
                          ? 'hover:bg-[#FFF7ED] dark:hover:bg-white/10'
                          : 'opacity-35 hover:opacity-70 hover:bg-[#FFF7ED] dark:hover:bg-white/5'
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          {/* Quick Presets */}
          <div className="mt-2.5 pt-2.5 border-t border-[#FDE6D2] dark:border-white/10 flex items-center gap-1.5">
            {presets.map((p) => {
              const active = p.iso === value;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => pickDate(p.iso)}
                  className={`flex-1 py-1 px-2 rounded-lg text-[10px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#F97316]/15 text-[#EA580C] dark:text-[#FB923C]'
                      : 'bg-black/[0.03] dark:bg-white/5 hover:bg-[#FFF7ED] dark:hover:bg-white/10 text-slate-500 dark:text-slate-300'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
