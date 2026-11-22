import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Wallet,
  CheckSquare,
  BookOpen,
  TrendingUp,
  LogOut,
  Radio,
  Sun,
  Moon,
} from 'lucide-react';
import { useHealthWakeup } from '../hooks/useHealthWakeup';
import { useTheme } from '../context/ThemeContext';

const NAV_ITEMS = [
  { path: '/', label: 'Today', icon: Calendar },
  { path: '/expenses', label: 'Expenses', icon: Wallet },
  { path: '/targets', label: 'Targets', icon: CheckSquare },
  { path: '/learning', label: 'Learning', icon: BookOpen },
  { path: '/charts', label: 'Charts', icon: TrendingUp },
];

export default function Layout() {
  const navigate = useNavigate();
  const { isWaking } = useHealthWakeup();
  const { isDark, toggleTheme } = useTheme();
  const user = JSON.parse(localStorage.getItem('dinfolio_user') || '{}');

  const handleLogout = () => {
    localStorage.removeItem('dinfolio_token');
    localStorage.removeItem('dinfolio_user');
    navigate('/login');
  };

  const todayFormatted = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(new Date());

  return (
    <div
      className={`min-h-screen flex flex-col md:flex-row transition-colors duration-200 ${
        isDark
          ? 'bg-[#060B15] text-[#F3F7FC]'
          : 'bg-[#D9DEE7] text-[#111923]'
      }`}
    >
      {/* Desktop Left Sidebar (240px wide) */}
      <aside
        className={`hidden md:flex md:w-60 flex-col p-4 sticky top-0 h-screen transition-colors duration-200 z-30 ${
          isDark
            ? 'border-r border-[#1B3F57]/80 bg-[#0D1724]/90 text-[#F3F7FC]'
            : 'border-r border-[#CDD5DF] bg-[#E9EDF2] text-[#111923]'
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-2 py-3 mb-6">
          <div className="h-10 w-10 rounded-[12px] bg-gradient-to-tr from-[#00B98B] to-[#006C60] flex items-center justify-center font-black text-white shadow-md shadow-[#00B98B]/20">
            D
          </div>
          <div>
            <span
              className={`text-lg font-extrabold tracking-tight ${
                isDark ? 'text-[#00CAA7]' : 'text-[#111923]'
              }`}
            >
              Dinfolio
            </span>
            <p className="text-[11px] font-medium text-[#435269] dark:text-[#91A8BF]">
              Personal Life OS • {todayFormatted}
            </p>
          </div>
        </div>

        {/* Cold-start wakeup notice */}
        {isWaking && (
          <div className="mb-4 flex items-center gap-2 rounded-xl bg-amber-500/10 border border-amber-500/30 px-3 py-2 text-xs text-amber-600 dark:text-amber-300">
            <Radio className="h-3.5 w-3.5 animate-pulse text-amber-500" />
            <span>Waking backend service...</span>
          </div>
        )}

        {/* Navigation Items (Exact 5 items, exact order) */}
        <nav className="flex-1 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                className={({ isActive }) => {
                  if (isActive) {
                    return isDark
                      ? 'flex items-center gap-3 px-3.5 py-2.5 rounded-[10px] font-semibold text-sm bg-gradient-to-r from-[#00BF8F]/15 to-[#00D6BF]/10 text-[#00CAA7] border border-[#00CAA7]/30'
                      : 'flex items-center gap-3 px-3.5 py-2.5 rounded-[10px] font-semibold text-sm bg-[#111317] text-white shadow-sm';
                  }
                  return isDark
                    ? 'flex items-center gap-3 px-3.5 py-2.5 rounded-[10px] font-medium text-sm text-[#91A8BF] hover:text-[#F3F7FC] hover:bg-[#070E19] transition-colors'
                    : 'flex items-center gap-3 px-3.5 py-2.5 rounded-[10px] font-medium text-sm text-[#435269] hover:text-[#111923] hover:bg-[#E2E9EF] transition-colors';
                }}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom Sidebar: Theme & Profile */}
        <div
          className={`mt-auto pt-4 space-y-3 border-t ${
            isDark ? 'border-[#1B3F57]/60' : 'border-[#CDD5DF]'
          }`}
        >
          {/* Theme Switcher Row */}
          <div className="flex items-center justify-between px-2">
            <span className="text-xs text-[#435269] dark:text-[#91A8BF] font-medium">
              Theme
            </span>
            <button
              onClick={toggleTheme}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                isDark
                  ? 'border-[#1B3F57] bg-[#070E19] text-[#91A8BF] hover:text-[#00CAA7]'
                  : 'border-[#CDD5DF] bg-[#E7ECF2] text-[#111923] hover:bg-[#E2E9EF]'
              }`}
            >
              {isDark ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-[#F4B340]" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-[#111923]" />
                  <span>Dark</span>
                </>
              )}
            </button>
          </div>

          {/* User Profile & Logout */}
          <div
            className={`flex items-center justify-between px-2 pt-2 border-t ${
              isDark ? 'border-[#1B3F57]/40' : 'border-[#CDD5DF]'
            }`}
          >
            <div className="overflow-hidden">
              <p
                className={`text-sm font-bold truncate ${
                  isDark ? 'text-[#F3F7FC]' : 'text-[#111923]'
                }`}
              >
                {user.fullName || 'User'}
              </p>
              <p className="text-xs text-[#5E6B7C] dark:text-[#91A8BF] truncate">
                {user.email || ''}
              </p>
            </div>
            <button
              onClick={handleLogout}
              title="Logout"
              className="p-2 text-[#5E6B7C] hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area (Fluid Widescreen Layout: max-w-7xl) */}
      <div className="flex-1 flex flex-col min-h-screen">
        {/* Mobile Header */}
        <header
          className={`md:hidden flex items-center justify-between px-4 py-3 border-b sticky top-0 z-30 backdrop-blur ${
            isDark
              ? 'bg-[#0D1724]/90 border-[#1B3F57]'
              : 'bg-[#E9EDF2]/95 border-[#CDD5DF]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-tr from-[#00B98B] to-[#006C60] flex items-center justify-center font-black text-white text-sm">
              D
            </div>
            <div>
              <span
                className={`font-extrabold text-base ${
                  isDark ? 'text-[#00CAA7]' : 'text-[#111923]'
                }`}
              >
                Dinfolio
              </span>
              <span className="text-[11px] text-[#5E6B7C] dark:text-[#91A8BF] ml-2">
                {todayFormatted}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isWaking && (
              <span className="flex items-center gap-1 text-[11px] text-amber-600 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/30">
                <Radio className="h-3 w-3 animate-pulse" /> Waking
              </span>
            )}
            <button
              onClick={toggleTheme}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className={`p-1.5 rounded-lg border cursor-pointer ${
                isDark
                  ? 'border-[#1B3F57] bg-[#070E19] text-[#F4B340]'
                  : 'border-[#CDD5DF] bg-[#E7ECF2] text-[#111923]'
              }`}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              onClick={handleLogout}
              className="p-1.5 text-[#5E6B7C] hover:text-rose-500 rounded-lg cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Page Content: Widened to max-w-7xl with fluid padding */}
        <main className="flex-1 p-4 sm:p-6 md:p-8 max-w-7xl w-full mx-auto pb-24 md:pb-8">
          <Outlet />
        </main>

        {/* Mobile Fixed Bottom Navigation Bar */}
        <nav
          className={`md:hidden fixed bottom-0 left-0 right-0 z-40 backdrop-blur border-t px-2 py-1.5 flex justify-around ${
            isDark
              ? 'bg-[#0D1724]/95 border-[#1B3F57]'
              : 'bg-[#E9EDF2]/95 border-[#CDD5DF]'
          }`}
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                className={({ isActive }) => {
                  if (isActive) {
                    return isDark
                      ? 'flex flex-col items-center justify-center py-1 px-3 rounded-lg text-[10px] font-bold text-[#00CAA7]'
                      : 'flex flex-col items-center justify-center py-1 px-3 rounded-lg text-[10px] font-bold text-[#111923]';
                  }
                  return 'flex flex-col items-center justify-center py-1 px-3 rounded-lg text-[10px] font-medium text-[#435269] dark:text-[#91A8BF] hover:text-[#111923] dark:hover:text-[#F3F7FC]';
                }}
              >
                <Icon className="h-5 w-5 mb-0.5" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
