import React, { useState } from 'react';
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
  UserCog,
  X,
  AlertCircle,
  CheckCircle2,
  ArrowLeftRight,
  KeyRound,
  PiggyBank,
  CalendarRange,
} from 'lucide-react';
import { useHealthWakeup } from '../hooks/useHealthWakeup';
import { useTheme } from '../context/ThemeContext';
import apiClient from '../api/apiClient';

const NAV_ITEMS = [
  { path: '/', label: 'Today', icon: Calendar },
  { path: '/expenses', label: 'Expenses', icon: Wallet },
  { path: '/savings', label: 'Savings', icon: PiggyBank },
  { path: '/targets', label: 'Targets', icon: CheckSquare },
  { path: '/learning', label: 'Learning', icon: BookOpen },
  { path: '/charts', label: 'Charts', icon: TrendingUp },
  { path: '/weekly-review', label: 'Weekly', icon: CalendarRange },
];

export default function Layout() {
  const navigate = useNavigate();
  const { isWaking } = useHealthWakeup();
  const { isDark, toggleTheme } = useTheme();
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('dinfolio_user') || '{}'));

  // Profile & Password Modal State
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [fullNameInput, setFullNameInput] = useState(user.fullName || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [featureKeyInput, setFeatureKeyInput] = useState('');

  const visibleNavItems = user.duesUnlocked
    ? [
        NAV_ITEMS[0],
        NAV_ITEMS[1],
        NAV_ITEMS[2],
        { path: '/dues', label: 'Dues', icon: ArrowLeftRight },
        NAV_ITEMS[3],
        NAV_ITEMS[4],
        NAV_ITEMS[5],
        NAV_ITEMS[6],
      ]
    : NAV_ITEMS;

  const openProfileModal = () => {
    setFullNameInput(user.fullName || '');
    setCurrentPassword('');
    setNewPassword('');
    setFeatureKeyInput('');
    setProfileMsg('');
    setProfileErr('');
    setIsProfileOpen(true);
  };

  const handleUnlockFeature = async (e) => {
    e.preventDefault();
    setProfileErr('');
    setProfileMsg('');
    if (!featureKeyInput.trim()) return;
    try {
      setSavingProfile(true);
      const res = await apiClient.post('/api/v1/auth/unlock-dues', {
        key: featureKeyInput.trim(),
      });
      const updatedUser = { ...user, duesUnlocked: res.data.duesUnlocked };
      localStorage.setItem('dinfolio_user', JSON.stringify(updatedUser));
      setUser(updatedUser);
      setFeatureKeyInput('');
      setProfileMsg('Dues module unlocked permanently!');
    } catch (err) {
      setProfileErr(err.response?.data?.detail || 'Invalid feature key.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveName = async (e) => {
    e.preventDefault();
    setProfileErr('');
    setProfileMsg('');
    if (!fullNameInput.trim()) return;
    try {
      setSavingProfile(true);
      const res = await apiClient.patch('/api/v1/auth/profile', {
        fullName: fullNameInput.trim(),
      });
      const updatedUser = { ...user, fullName: res.data.fullName };
      localStorage.setItem('dinfolio_user', JSON.stringify(updatedUser));
      setUser(updatedUser);
      setProfileMsg('Name updated successfully.');
    } catch (err) {
      setProfileErr(err.response?.data?.detail || 'Failed to update name.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setProfileErr('');
    setProfileMsg('');
    if (newPassword.length < 6) {
      setProfileErr('New password must be at least 6 characters.');
      return;
    }
    try {
      setSavingProfile(true);
      await apiClient.patch('/api/v1/auth/password', {
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setProfileMsg('Password changed successfully.');
    } catch (err) {
      setProfileErr(err.response?.data?.detail || 'Failed to change password.');
    } finally {
      setSavingProfile(false);
    }
  };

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
          {visibleNavItems.map((item) => {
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
            <button
              type="button"
              onClick={openProfileModal}
              title="Profile & Password Settings"
              className="overflow-hidden text-left flex-1 group cursor-pointer"
            >
              <p
                className={`text-sm font-bold truncate flex items-center gap-1.5 group-hover:text-[#008F7B] dark:group-hover:text-[#00CAA7] transition-colors ${
                  isDark ? 'text-[#F3F7FC]' : 'text-[#111923]'
                }`}
              >
                <span className="truncate">{user.fullName || 'User'}</span>
                <UserCog className="h-3.5 w-3.5 shrink-0 opacity-60 group-hover:opacity-100" />
              </p>
              <p className="text-xs text-[#5E6B7C] dark:text-[#91A8BF] truncate">
                {user.email || ''}
              </p>
            </button>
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
              type="button"
              onClick={openProfileModal}
              title="Profile & Password"
              className={`p-1.5 rounded-lg border cursor-pointer ${
                isDark
                  ? 'border-[#1B3F57] bg-[#070E19] text-[#91A8BF] hover:text-[#00CAA7]'
                  : 'border-[#CDD5DF] bg-[#E7ECF2] text-[#111923]'
              }`}
            >
              <UserCog className="h-4 w-4" />
            </button>
            {user.duesUnlocked && (
              <NavLink
                to="/dues"
                title="Dues"
                className={`p-1.5 rounded-lg border cursor-pointer ${
                  isDark
                    ? 'border-[#1B3F57] bg-[#070E19] text-[#00CAA7]'
                    : 'border-[#CDD5DF] bg-[#E7ECF2] text-[#008F7B]'
                }`}
              >
                <ArrowLeftRight className="h-4 w-4" />
              </NavLink>
            )}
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
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                className={({ isActive }) => {
                  if (isActive) {
                    return isDark
                      ? 'flex flex-col items-center justify-center py-1 px-2.5 rounded-lg text-[10px] font-bold text-[#00CAA7]'
                      : 'flex flex-col items-center justify-center py-1 px-2.5 rounded-lg text-[10px] font-bold text-[#111923]';
                  }
                  return 'flex flex-col items-center justify-center py-1 px-2.5 rounded-lg text-[10px] font-medium text-[#435269] dark:text-[#91A8BF] hover:text-[#111923] dark:hover:text-[#F3F7FC]';
                }}
              >
                <Icon className="h-5 w-5 mb-0.5" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Profile & Change Password Modal */}
      {isProfileOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[22px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserCog className="h-5 w-5 text-[#008F7B] dark:text-[#00CAA7]" />
                <h3 className="text-base font-bold text-[#111923] dark:text-white">
                  Profile & Password
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsProfileOpen(false)}
                className="text-[#637083] hover:text-[#111923] p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {profileErr && (
              <div className="p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{profileErr}</span>
              </div>
            )}
            {profileMsg && (
              <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs font-semibold text-[#006C60] dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{profileMsg}</span>
              </div>
            )}

            <form onSubmit={handleSaveName} className="space-y-2.5 pb-4 border-b border-[#CCD3DE] dark:border-slate-800">
              <label className="block text-xs font-bold text-[#111923] dark:text-slate-300">
                Full Name
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={fullNameInput}
                  onChange={(e) => setFullNameInput(e.target.value)}
                  className="flex-1 bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-xs sm:text-sm text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                />
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-[#00B98B] hover:bg-[#059669] text-[#071C17] cursor-pointer disabled:opacity-50"
                >
                  Save
                </button>
              </div>
            </form>

            <form onSubmit={handleChangePassword} className="space-y-3">
              <p className="text-xs font-bold text-[#111923] dark:text-slate-300">
                Change Password
              </p>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-xs text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
              />
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 6 characters)"
                className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-xs text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
              />
              <button
                type="submit"
                disabled={savingProfile}
                className="w-full py-2.5 text-xs font-bold rounded-xl bg-[#111317] hover:bg-[#282D34] text-white cursor-pointer disabled:opacity-50"
              >
                Update Password
              </button>
            </form>

            {/* Feature Key Unlock Section */}
            <div className="pt-4 border-t border-[#CCD3DE] dark:border-slate-800 space-y-2.5">
              <p className="text-xs font-bold text-[#111923] dark:text-slate-300 flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5 text-[#008F7B] dark:text-[#00CAA7]" />
                <span>Access Key</span>
              </p>
              {user.duesUnlocked ? (
                <div className="p-2.5 rounded-xl bg-[#DCEBE6] dark:bg-emerald-500/15 border border-[#00B98B]/30 text-xs font-bold text-[#006C60] dark:text-emerald-300 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4" /> Dues Module Unlocked
                  </span>
                  <NavLink
                    to="/dues"
                    onClick={() => setIsProfileOpen(false)}
                    className="underline text-[11px]"
                  >
                    Open Dues
                  </NavLink>
                </div>
              ) : (
                <form onSubmit={handleUnlockFeature} className="flex gap-2">
                  <input
                    type="text"
                    value={featureKeyInput}
                    onChange={(e) => setFeatureKeyInput(e.target.value)}
                    placeholder="Enter key..."
                    className="flex-1 bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-xs text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                  />
                  <button
                    type="submit"
                    disabled={savingProfile || !featureKeyInput.trim()}
                    className="px-4 py-2 text-xs font-bold rounded-xl bg-[#00B98B] hover:bg-[#059669] text-[#071C17] cursor-pointer disabled:opacity-50"
                  >
                    Unlock
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
