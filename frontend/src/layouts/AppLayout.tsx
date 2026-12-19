import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, Clock, CalendarDays, Wallet, CheckSquare,
  Bot, SearchCode, GitCompare, Mail, Sparkles, Workflow, BarChart3,
  ShieldCheck, Settings, Bell, ChevronLeft, ChevronRight, LogOut, Search, Menu, X, Sun, Moon
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { NexoraLogo } from '../components/NexoraLogo';
import { Backdrop } from '../components/Backdrop';
import { CommandPalette } from '../components/CommandPalette';
import { useAuth, UserRole } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';

interface NavItem {
  to: string;
  label: string;
  icon: React.ElementType;
  section: 'WORKSPACE' | 'AI INTELLIGENCE' | 'OPERATIONS';
  roles?: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, section: 'WORKSPACE' },
  { to: '/employees', label: 'Employees', icon: Users, section: 'WORKSPACE' },
  { to: '/attendance', label: 'Attendance', icon: Clock, section: 'WORKSPACE' },
  { to: '/leave', label: 'Leave', icon: CalendarDays, section: 'WORKSPACE' },
  { to: '/payroll', label: 'Payroll', icon: Wallet, section: 'WORKSPACE', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'PAYROLL_ADMIN', 'EMPLOYEE'] },
  { to: '/autopilot', label: 'Autopilot', icon: Bot, section: 'AI INTELLIGENCE' },
  { to: '/sherlock', label: 'Sherlock', icon: SearchCode, section: 'AI INTELLIGENCE', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'PAYROLL_ADMIN', 'DEPARTMENT_MANAGER'] },
  { to: '/digital-twin', label: 'Digital Twin', icon: GitCompare, section: 'AI INTELLIGENCE', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'PAYROLL_ADMIN'] },
  { to: '/connect', label: 'Connect', icon: Mail, section: 'AI INTELLIGENCE', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'PAYROLL_ADMIN', 'DEPARTMENT_MANAGER'] },
  { to: '/intelligence', label: 'HR Intelligence', icon: Sparkles, section: 'AI INTELLIGENCE' },
  { to: '/approvals', label: 'Approvals', icon: CheckSquare, section: 'OPERATIONS' },
  { to: '/automation', label: 'Automation', icon: Workflow, section: 'OPERATIONS', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'PAYROLL_ADMIN'] },
  { to: '/reports', label: 'Reports', icon: BarChart3, section: 'OPERATIONS' },
  { to: '/audit', label: 'Audit Trail', icon: ShieldCheck, section: 'OPERATIONS', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'PAYROLL_ADMIN', 'DEPARTMENT_MANAGER'] },
  { to: '/settings', label: 'Settings', icon: Settings, section: 'OPERATIONS' },
];

export const AppLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Ctrl+K / Cmd+K opens the command palette
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => (await api.get('/notifications')).data,
    refetchInterval: 30000,
  });

  const { data: approvals = [] } = useQuery({
    queryKey: ['approvals-badge'],
    queryFn: async () => (await api.get('/approvals', { params: { status: 'PENDING' } })).data,
    refetchInterval: 45000,
  });

  const unreadCount = notifications.filter((n: any) => !n.isRead).length;
  const visibleNav = NAV_ITEMS.filter((item) => !item.roles || (user && item.roles.includes(user.role)));
  const activeItem = visibleNav.find((i) => i.to === location.pathname) || visibleNav[0];
  const sections: Array<'WORKSPACE' | 'AI INTELLIGENCE' | 'OPERATIONS'> = ['WORKSPACE', 'AI INTELLIGENCE', 'OPERATIONS'];

  return (
    <div className={`nx-shell ${collapsed ? 'is-collapsed' : ''}`}>
      <Backdrop />
      <div className={`nx-scrim lg:hidden ${mobileOpen ? 'show' : ''}`} onClick={() => setMobileOpen(false)} />

      <aside className={`nx-aside ${mobileOpen ? 'open' : ''}`}>
        <div className="nx-brandrow">
          <NexoraLogo collapsed={collapsed} variant="dark" />
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="nx-iconbtn hidden lg:inline-flex"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <button onClick={() => setMobileOpen(false)} className="nx-iconbtn inline-flex lg:hidden" aria-label="Close menu">
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="nx-nav">
          {sections.map((sec) => {
            const items = visibleNav.filter((i) => i.section === sec);
            if (items.length === 0) return null;
            return (
              <div key={sec}>
                <h4>{sec}</h4>
                {items.map((item) => {
                  const Icon = item.icon;
                  const showBadge = item.to === '/approvals' && approvals.length > 0;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) => `nx-link ${isActive ? 'active' : ''}`}
                      title={collapsed ? item.label : undefined}
                    >
                      <div>
                        <Icon className="w-[18px] h-[18px]" />
                        <span className="truncate">{item.label}</span>
                      </div>
                      {showBadge && <b>{approvals.length}</b>}
                    </NavLink>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="nx-foot">
          <div className="nx-demo">
            <strong>
              <i /> Demo workspace
            </strong>
            <p>Using synthetic data</p>
            <img src="/hills.svg" alt="" />
          </div>
          <button
            className="nx-signout"
            onClick={() => {
              logout();
              navigate('/login');
            }}
          >
            <LogOut className="w-[18px] h-[18px] shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="nx-main">
        <header className="nx-header">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setMobileOpen(true)} className="nx-icon inline-flex lg:hidden" aria-label="Open menu">
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-[13px] flex items-center gap-2 min-w-0">
              <span className="text-[#86695A] hidden sm:inline">Workspace</span>
              <span className="text-[#A98C7C] hidden sm:inline">&gt;</span>
              <span className="font-semibold truncate">{activeItem?.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <div className="nx-search hidden md:flex">
              <Search className="w-4 h-4 text-[#A98C7C]" />
              <input
                data-bare
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchQuery.trim()) {
                    navigate(`/employees?search=${encodeURIComponent(searchQuery.trim())}`);
                  }
                }}
                placeholder="Search employees..."
              />
              <kbd onClick={() => setPaletteOpen(true)} className="cursor-pointer" title="Open command palette">Ctrl K</kbd>
            </div>

            <button
              onClick={toggleTheme}
              className="nx-icon theme-toggle inline-flex justify-center"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-pressed={theme === 'dark'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              <Sun className="sun w-[19px] h-[19px]" />
              <Moon className="moon w-[19px] h-[19px]" />
            </button>

            <button onClick={() => navigate('/autopilot')} className="nx-icon nx-bell inline-flex justify-center" title="Notifications">
              <Bell className="w-[19px] h-[19px]" />
              {unreadCount > 0 && <i />}
            </button>

            <span className="hidden sm:block w-px h-7 bg-[#FDE6D2] mx-1" />

            <button
              onClick={() => setProfileOpen(true)}
              className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-xl transition-colors text-left hover:bg-[#FFF1E6]"
              title="Open Profile & Account Menu"
            >
              <span className="nx-avatar">{user?.fullName?.slice(0, 2).toUpperCase() || 'NX'}</span>
              <div className="hidden sm:block leading-tight">
                <div className="text-[13px] font-semibold">{user?.fullName?.split(' (')[0]}</div>
                <div className="text-[11px] text-[#A98C7C] capitalize">
                  {user?.role.replace(/_/g, ' ').toLowerCase()}
                </div>
              </div>
            </button>
          </div>
        </header>

        <main className="nx-content">
          <div key={location.pathname} className="page-enter">
            <Outlet />
          </div>
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} pages={visibleNav} />

      {/* Right-side profile drawer */}
      {profileOpen && (
        <div className="nx-overlay fixed inset-0 z-[70] flex justify-end backdrop-blur-[2px]" onClick={() => setProfileOpen(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="nx-drawer w-full max-w-sm h-full flex flex-col justify-between p-6 shadow-2xl"
          >
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-[#FDE6D2] dark:border-white/10 pb-4">
                <span className="text-sm font-bold">Account & Profile</span>
                <button
                  onClick={() => setProfileOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-[#FFF1E6] dark:hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#FB923C] to-[#EA580C] text-white flex items-center justify-center text-base font-bold shadow">
                  {user?.fullName?.slice(0, 2).toUpperCase() || 'NX'}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">{user?.fullName}</div>
                  <div className="text-xs text-[#A98C7C] truncate">{user?.email}</div>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[#F97316]/15 text-[#EA580C] text-[10px] font-semibold">
                    {user?.role.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[#FFF7ED] dark:bg-white/5 border border-[#FDE6D2] dark:border-white/10">
                  <div className="text-[#A98C7C]">Department</div>
                  <div className="font-semibold mt-0.5">{user?.department || 'Operations'}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#FFF7ED] dark:bg-white/5 border border-[#FDE6D2] dark:border-white/10">
                  <div className="text-[#A98C7C]">Location</div>
                  <div className="font-semibold mt-0.5">{user?.location || 'Bengaluru HQ'}</div>
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-[#FDE6D2] dark:border-white/10">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A98C7C] pb-1">Quick Actions</div>
                {[
                  { to: '/settings', icon: Settings, label: 'Settings & System Health' },
                  { to: '/attendance', icon: Clock, label: 'My Attendance & Offline Sync' },
                  { to: '/leave', icon: CalendarDays, label: 'My Leave Balances' },
                ].map(({ to, icon: Icon, label }) => (
                  <button
                    key={to}
                    onClick={() => {
                      setProfileOpen(false);
                      navigate(to);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium hover:bg-[#FFF1E6] dark:hover:bg-white/10 transition-colors"
                  >
                    <Icon className="w-4 h-4 text-[#F97316]" />
                    <span>{label}</span>
                  </button>
                ))}
                <button
                  onClick={toggleTheme}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium hover:bg-[#FFF1E6] dark:hover:bg-white/10 transition-colors"
                >
                  <span className="flex items-center gap-3">
                    {theme === 'dark' ? <Sun className="w-4 h-4 text-[#FB923C]" /> : <Moon className="w-4 h-4 text-[#F97316]" />}
                    <span>Appearance</span>
                  </span>
                  <span className="text-[11px] text-[#A98C7C] capitalize">{theme} mode</span>
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-[#FDE6D2] dark:border-white/10">
              <button
                onClick={() => {
                  setProfileOpen(false);
                  logout();
                  navigate('/login');
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1F1A17] hover:bg-black text-white font-semibold text-xs transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
