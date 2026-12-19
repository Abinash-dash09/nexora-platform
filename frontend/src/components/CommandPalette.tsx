import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CornerDownLeft, LogOut, Moon, Search, Sun, User } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export interface PaletteNav {
  to: string;
  label: string;
  icon: React.ElementType;
}

interface Command {
  id: string;
  group: 'Pages' | 'Actions' | 'Employees';
  label: string;
  hint?: string;
  icon: React.ElementType;
  run: () => void;
}

/** Ctrl+K / Cmd+K command palette. Pass the pages the signed-in user may see. */
export const CommandPalette: React.FC<{ open: boolean; onClose: () => void; pages: PaletteNav[] }> = ({
  open,
  onClose,
  pages,
}) => {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setCursor(0);
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const q = query.trim();
  const { data: people } = useQuery({
    queryKey: ['palette-employees', q],
    queryFn: async () => (await api.get('/employees', { params: { search: q, limit: 5 } })).data,
    enabled: open && q.length >= 2,
    staleTime: 15000,
  });

  const commands = useMemo<Command[]>(() => {
    const go = (to: string) => () => navigate(to);
    const list: Command[] = [
      ...pages.map((p) => ({ id: 'p' + p.to, group: 'Pages' as const, label: p.label, icon: p.icon, run: go(p.to) })),
      {
        id: 'a-theme',
        group: 'Actions',
        label: theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode',
        icon: theme === 'dark' ? Sun : Moon,
        run: toggleTheme,
      },
      { id: 'a-out', group: 'Actions', label: 'Sign out', icon: LogOut, run: logout },
      ...((people?.items as any[]) || []).map((e) => ({
        id: 'e' + e.id,
        group: 'Employees' as const,
        label: e.fullName,
        hint: `${e.employeeCode} · ${e.designation}`,
        icon: User,
        run: go(`/employees?search=${encodeURIComponent(e.fullName)}`),
      })),
    ];
    if (!q) return list.filter((c) => c.group !== 'Employees');
    const needle = q.toLowerCase();
    return list.filter((c) => c.group === 'Employees' || c.label.toLowerCase().includes(needle));
  }, [pages, people, q, theme, navigate, toggleTheme, logout]);

  useEffect(() => setCursor(0), [q]);

  if (!open) return null;

  const choose = (c?: Command) => {
    if (!c) return;
    onClose();
    c.run();
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCursor((i) => Math.min(i + 1, commands.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCursor((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(commands[cursor]);
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  let lastGroup = '';
  return (
    <div className="nx-palette-overlay" onMouseDown={onClose}>
      <div className="nx-palette" onMouseDown={(e) => e.stopPropagation()} onKeyDown={onKey} role="dialog" aria-label="Command palette">
        <div className="nx-palette-input">
          <Search className="w-[18px] h-[18px] text-[#A98C7C]" />
          <input
            data-bare
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages, actions or employees..."
          />
          <kbd>Esc</kbd>
        </div>
        <div className="nx-palette-list">
          {commands.length === 0 && <div className="px-4 py-8 text-center text-sm text-[#86695A]">No results for “{q}”</div>}
          {commands.map((c, i) => {
            const head = c.group !== lastGroup ? c.group : '';
            lastGroup = c.group;
            const Icon = c.icon;
            return (
              <React.Fragment key={c.id}>
                {head && <div className="nx-palette-group">{head}</div>}
                <button
                  className={`nx-palette-item ${i === cursor ? 'is-active' : ''}`}
                  onMouseEnter={() => setCursor(i)}
                  onClick={() => choose(c)}
                >
                  <span className="nx-palette-ico">
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="flex-1 text-left">
                    {c.label}
                    {c.hint && <span className="ml-2 text-[11px] text-[#A98C7C]">{c.hint}</span>}
                  </span>
                  {i === cursor && <CornerDownLeft className="w-3.5 h-3.5 text-[#A98C7C]" />}
                </button>
              </React.Fragment>
            );
          })}
        </div>
        <div className="nx-palette-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
          <span><kbd>Enter</kbd> open</span>
        </div>
      </div>
    </div>
  );
};
