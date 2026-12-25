import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Lock,
  Mail,
  User,
  Sparkles,
  AlertCircle,
  Sun,
  Moon,
  CalendarCheck,
  Dumbbell,
  BookOpen,
  Target,
  IndianRupee,
} from 'lucide-react';
import apiClient from '../api/apiClient';
import { useTheme } from '../context/ThemeContext';
import { syncEngine } from '../offline/SyncEngine';
import { closeActiveDb, ensureActiveDb } from '../offline/db';

export default function LoginPage() {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const endpoint = isRegister ? '/api/v1/auth/register' : '/api/v1/auth/login';
      const payload = isRegister
        ? { email, password, fullName }
        : { email, password };

      const res = await apiClient.post(endpoint, payload);

      closeActiveDb();
      localStorage.setItem('dinfolio_token', res.data.token);
      localStorage.setItem('dinfolio_user', JSON.stringify(res.data.user));

      if (res.data?.user?.id) {
        try {
          await ensureActiveDb();
          syncEngine.initializeForUser(res.data.user.id);
        } catch {
          // Non-fatal if browser blocks IndexedDB; app falls back to online requests
        }
      }

      navigate('/');
    } catch (err) {
      if (err.response?.data?.errors) {
        const firstError = Object.values(err.response.data.errors)[0];
        setError(firstError);
      } else if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError(err.message || 'Authentication failed. Please verify credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={`relative min-h-screen w-full flex items-center justify-center p-4 sm:p-6 overflow-hidden transition-colors duration-200 select-none ${
        isDark
          ? 'bg-[#060B15] text-[#F3F7FC]'
          : 'bg-gradient-to-br from-[#DFE3EB] via-[#D9DEE7] to-[#CBD4DF] text-[#15191E]'
      }`}
    >
      {/* =========================================================================
          LAYER 1: BACKGROUND MIST / AURORA (Theme Specific)
          ========================================================================= */}
      {isDark ? (
        <>
          {/* Midnight Aurora for Dark Mode */}
          <div
            className="absolute -top-32 -left-32 w-[550px] h-[550px] bg-gradient-to-br from-[#00CAA7]/20 via-[#09B7F3]/15 to-transparent rounded-full blur-[130px] pointer-events-none animate-aurora-drift"
            aria-hidden="true"
          />
          <div
            className="absolute -bottom-32 -left-20 w-[500px] h-[500px] bg-gradient-to-tr from-[#00BF8F]/18 via-[#09B7F3]/12 to-transparent rounded-full blur-[120px] pointer-events-none animate-aurora-drift-reverse"
            aria-hidden="true"
          />
          <div
            className="absolute -bottom-24 -right-24 w-[600px] h-[600px] bg-gradient-to-tl from-[#A64DFA]/20 via-[#7928CA]/12 to-transparent rounded-full blur-[140px] pointer-events-none animate-aurora-drift"
            aria-hidden="true"
          />
        </>
      ) : (
        <>
          {/* Soft Daylight Aurora Mist for Light Mode (Muted Sage & Indigo) */}
          <div
            className="absolute -top-32 -left-32 w-[600px] h-[600px] bg-[radial-gradient(ellipse_at_center,rgba(104,153,158,0.18)_0%,transparent_60%)] filter blur-2xl pointer-events-none animate-aurora-drift"
            aria-hidden="true"
          />
          <div
            className="absolute -bottom-32 -right-32 w-[650px] h-[650px] bg-[radial-gradient(ellipse_at_center,rgba(115,135,176,0.15)_0%,transparent_65%)] filter blur-3xl pointer-events-none animate-aurora-drift-reverse"
            aria-hidden="true"
          />
        </>
      )}

      {/* =========================================================================
          LAYER 2: ORBITAL SVG PATH (Behind the card)
          ========================================================================= */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none select-none hidden lg:block"
        viewBox="0 0 1600 900"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="orbitGradDark" x1="10%" y1="20%" x2="90%" y2="80%">
            <stop offset="0%" stopColor="#00CAA7" stopOpacity="0.4" />
            <stop offset="35%" stopColor="#09B7F3" stopOpacity="0.3" />
            <stop offset="70%" stopColor="#A64DFA" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#00CAA7" stopOpacity="0.25" />
          </linearGradient>
          <filter id="nodeGlowDark" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Continuous elliptical orbit line */}
        <ellipse
          cx="800"
          cy="450"
          rx="580"
          ry="310"
          stroke={isDark ? 'url(#orbitGradDark)' : '#AFBBC8'}
          strokeWidth={isDark ? '1.4' : '1.2'}
          className={isDark ? 'opacity-60' : 'opacity-75'}
        />

        {/* Luminous/Neutral nodes */}
        <circle
          cx="280"
          cy="285"
          r="3"
          fill={isDark ? '#00CAA7' : '#7B9A9C'}
          filter={isDark ? 'url(#nodeGlowDark)' : undefined}
          className="animate-orbit-node"
        />
        <circle
          cx="225"
          cy="450"
          r="3.5"
          fill={isDark ? '#09B7F3' : '#7B9A9C'}
          filter={isDark ? 'url(#nodeGlowDark)' : undefined}
          className="animate-orbit-node"
          style={{ animationDelay: '1.5s' }}
        />
        <circle
          cx="330"
          cy="635"
          r="3"
          fill={isDark ? '#A64DFA' : '#7B9A9C'}
          filter={isDark ? 'url(#nodeGlowDark)' : undefined}
          className="animate-orbit-node"
          style={{ animationDelay: '3s' }}
        />
        <circle
          cx="1320"
          cy="285"
          r="3.5"
          fill={isDark ? '#F4B340' : '#7B9A9C'}
          filter={isDark ? 'url(#nodeGlowDark)' : undefined}
          className="animate-orbit-node"
          style={{ animationDelay: '2s' }}
        />
        <circle
          cx="1375"
          cy="450"
          r="3"
          fill={isDark ? '#A64DFA' : '#7B9A9C'}
          filter={isDark ? 'url(#nodeGlowDark)' : undefined}
          className="animate-orbit-node"
          style={{ animationDelay: '4s' }}
        />
      </svg>

      {/* =========================================================================
          LAYER 3: DESKTOP ORBITAL LIFE-DOMAIN INDICATORS (5 Domains around card)
          ========================================================================= */}
      {/* 1. EXPENSES (Upper-Left) */}
      <div
        className="hidden lg:flex absolute top-[14%] left-[7%] xl:left-[11%] flex-col items-center gap-2 select-none animate-domain-float z-10"
        style={{ animationDelay: '0s' }}
        aria-hidden="true"
      >
        <div
          className={`w-[72px] h-[72px] rounded-[18px] flex items-center justify-center transition-all ${
            isDark
              ? 'bg-[#0D1724] border border-[#00CAA7]/40 shadow-[0_0_20px_rgba(0,202,167,0.18)]'
              : 'bg-[#DCEBE6] border border-[#245D51]/30 shadow-[0_4px_16px_rgba(36,93,81,0.08)]'
          }`}
        >
          <IndianRupee
            className={`h-7 w-7 ${isDark ? 'text-[#00CAA7]' : 'text-[#245D51]'}`}
          />
        </div>
        <span
          className={`text-xs font-semibold tracking-wide ${
            isDark ? 'text-[#F3F7FC]' : 'text-[#15191E]'
          }`}
        >
          Expenses
        </span>
      </div>

      {/* 2. ACTIVITIES (Mid-Left) */}
      <div
        className="hidden lg:flex absolute top-[48%] left-[3%] xl:left-[6%] -translate-y-1/2 flex-col items-center gap-2 select-none animate-domain-float z-10"
        style={{ animationDelay: '1.8s' }}
        aria-hidden="true"
      >
        <div
          className={`w-[72px] h-[72px] rounded-[18px] flex items-center justify-center transition-all ${
            isDark
              ? 'bg-[#0D1724] border border-[#09B7F3]/40 shadow-[0_0_20px_rgba(9,183,243,0.18)]'
              : 'bg-[#DAE7F0] border border-[#2D5F84]/30 shadow-[0_4px_16px_rgba(45,95,132,0.08)]'
          }`}
        >
          <CalendarCheck
            className={`h-7 w-7 ${isDark ? 'text-[#09B7F3]' : 'text-[#2D5F84]'}`}
          />
        </div>
        <span
          className={`text-xs font-semibold tracking-wide ${
            isDark ? 'text-[#F3F7FC]' : 'text-[#15191E]'
          }`}
        >
          Activities
        </span>
      </div>

      {/* 3. HEALTH (Lower-Left) */}
      <div
        className="hidden lg:flex absolute bottom-[14%] left-[9%] xl:left-[13%] flex-col items-center gap-2 select-none animate-domain-float z-10"
        style={{ animationDelay: '3.2s' }}
        aria-hidden="true"
      >
        <div
          className={`w-[72px] h-[72px] rounded-[18px] flex items-center justify-center transition-all ${
            isDark
              ? 'bg-[#0D1724] border border-[#818cf8]/40 shadow-[0_0_20px_rgba(129,140,248,0.18)]'
              : 'bg-[#E5E0F1] border border-[#685AA4]/30 shadow-[0_4px_16px_rgba(104,90,164,0.08)]'
          }`}
        >
          <Dumbbell
            className={`h-7 w-7 ${isDark ? 'text-[#818cf8]' : 'text-[#685AA4]'}`}
          />
        </div>
        <span
          className={`text-xs font-semibold tracking-wide ${
            isDark ? 'text-[#F3F7FC]' : 'text-[#15191E]'
          }`}
        >
          Health
        </span>
      </div>

      {/* 4. LEARNING (Upper-Right) */}
      <div
        className="hidden lg:flex absolute top-[18%] right-[7%] xl:right-[11%] flex-col items-center gap-2 select-none animate-domain-float z-10"
        style={{ animationDelay: '1.2s' }}
        aria-hidden="true"
      >
        <div
          className={`w-[72px] h-[72px] rounded-[18px] flex items-center justify-center transition-all ${
            isDark
              ? 'bg-[#0D1724] border border-[#F4B340]/40 shadow-[0_0_20px_rgba(244,179,64,0.18)]'
              : 'bg-[#F0E5D8] border border-[#885D2E]/30 shadow-[0_4px_16px_rgba(136,93,46,0.08)]'
          }`}
        >
          <BookOpen
            className={`h-7 w-7 ${isDark ? 'text-[#F4B340]' : 'text-[#885D2E]'}`}
          />
        </div>
        <span
          className={`text-xs font-semibold tracking-wide ${
            isDark ? 'text-[#F3F7FC]' : 'text-[#15191E]'
          }`}
        >
          Learning
        </span>
      </div>

      {/* 5. HABITS (Mid-Right) */}
      <div
        className="hidden lg:flex absolute top-[50%] right-[3%] xl:right-[6%] -translate-y-1/2 flex-col items-center gap-2 select-none animate-domain-float z-10"
        style={{ animationDelay: '2.6s' }}
        aria-hidden="true"
      >
        <div
          className={`w-[72px] h-[72px] rounded-[18px] flex items-center justify-center transition-all ${
            isDark
              ? 'bg-[#0D1724] border border-[#A64DFA]/40 shadow-[0_0_20px_rgba(166,77,250,0.18)]'
              : 'bg-[#F0DFE6] border border-[#93445D]/30 shadow-[0_4px_16px_rgba(147,68,93,0.08)]'
          }`}
        >
          <Target
            className={`h-7 w-7 ${isDark ? 'text-[#A64DFA]' : 'text-[#93445D]'}`}
          />
        </div>
        <span
          className={`text-xs font-semibold tracking-wide ${
            isDark ? 'text-[#F3F7FC]' : 'text-[#15191E]'
          }`}
        >
          Habits
        </span>
      </div>

      {/* =========================================================================
          LAYER 4: FOREGROUND SOLID LOGIN CARD
          ========================================================================= */}
      <div
        className={`relative w-full max-w-[480px] sm:max-w-[510px] rounded-[24px] p-6 sm:p-10 z-20 transition-all duration-200 ${
          isDark
            ? 'bg-[#0D1724] border border-[#1B3F57] shadow-[0_16px_50px_rgba(0,0,0,0.85)]'
            : 'bg-[#EFF1F5] border border-[#CCD3DE] shadow-[0_12px_32px_rgba(37,46,62,0.10)]'
        }`}
      >
        {/* Top-Right Theme Toggle */}
        <div className="flex justify-end -mt-2 -mr-2 mb-2">
          <button
            type="button"
            onClick={toggleTheme}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className={`p-2 rounded-xl border transition shadow-sm cursor-pointer ${
              isDark
                ? 'bg-[#070E19] border-[#1B3F57] hover:border-[#00CAA7]/50 text-[#91A8BF] hover:text-[#00CAA7]'
                : 'bg-[#E3E7ED] border-[#CCD3DE] hover:border-[#B6C0CD] text-[#4F5B6A] hover:text-[#15191E]'
            }`}
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-[#F4B340]" />
            ) : (
              <Moon className="h-4 w-4 text-[#15191E]" />
            )}
          </button>
        </div>

        {/* Brand Mark & Title */}
        <div className="text-center mb-6">
          <div className="inline-flex h-14 w-14 rounded-[16px] bg-gradient-to-tr from-[#00BF8F] to-[#00D6BF] items-center justify-center font-black text-[#060B15] text-2xl shadow-md shadow-[#00BF8F]/25 mb-3">
            D
          </div>
          <h1
            className={`text-3xl font-extrabold tracking-tight ${
              isDark ? 'text-[#00CAA7]' : 'text-[#15191E]'
            }`}
          >
            Dinfolio
          </h1>
          <p
            className={`text-xs mt-1 font-medium ${
              isDark ? 'text-[#91A8BF]' : 'text-[#4F5B6A]'
            }`}
          >
            Record your day in 2–3 minutes • Zero-friction tracker
          </p>
        </div>

        {/* Two-Tab Auth Switch */}
        <div
          className={`flex p-1.5 rounded-[12px] mb-6 border ${
            isDark
              ? 'bg-[#070E19] border-[#1B3F57]'
              : 'bg-[#E3E7ED] border-[#CCD3DE]'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setIsRegister(false);
              setError('');
            }}
            className={`flex-1 py-2 text-xs font-bold rounded-[9px] transition-all duration-150 cursor-pointer ${
              !isRegister
                ? isDark
                  ? 'bg-gradient-to-r from-[#00BF8F] to-[#00D6BF] text-[#060B15] shadow-md shadow-[#00BF8F]/20'
                  : 'bg-[#111317] text-white shadow-sm'
                : isDark
                ? 'text-[#91A8BF] hover:text-[#F3F7FC]'
                : 'text-[#4F5B6A] hover:text-[#15191E]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRegister(true);
              setError('');
            }}
            className={`flex-1 py-2 text-xs font-bold rounded-[9px] transition-all duration-150 cursor-pointer ${
              isRegister
                ? isDark
                  ? 'bg-gradient-to-r from-[#00BF8F] to-[#00D6BF] text-[#060B15] shadow-md shadow-[#00BF8F]/20'
                  : 'bg-[#111317] text-white shadow-sm'
                : isDark
                ? 'text-[#91A8BF] hover:text-[#F3F7FC]'
                : 'text-[#4F5B6A] hover:text-[#15191E]'
            }`}
          >
            Register Owner
          </button>
        </div>

        {/* Error Alert Banner */}
        {error && (
          <div
            className={`mb-5 flex items-center gap-2.5 p-3.5 rounded-[12px] text-xs border ${
              isDark
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                : 'bg-rose-50 border border-rose-200 text-rose-700'
            }`}
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span className="font-semibold leading-relaxed">{error}</span>
          </div>
        )}

        {/* Form Fields */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <div className="space-y-1.5">
              <label
                className={`block text-xs font-bold ${
                  isDark ? 'text-[#F3F7FC]' : 'text-[#15191E]'
                }`}
              >
                Full Name
              </label>
              <div className="relative">
                <User
                  className={`absolute left-3.5 top-3.5 h-4 w-4 ${
                    isDark ? 'text-[#91A8BF]' : 'text-[#637083]'
                  }`}
                />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Alex Sharma"
                  className={`w-full rounded-[11px] py-3 pl-10 pr-4 text-sm transition focus:outline-none ${
                    isDark
                      ? 'bg-[#070E19] border border-[#1B3F57] text-[#F3F7FC] placeholder-[#91A8BF]/60 focus:ring-2 focus:ring-[#2BDCC6] focus:border-[#2BDCC6]'
                      : 'bg-[#E3E7ED] border border-[#CCD3DE] text-[#15191E] placeholder-[#637083] focus:ring-2 focus:ring-[#245C73] focus:border-[#245C73]'
                  }`}
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              className={`block text-xs font-bold ${
                isDark ? 'text-[#F3F7FC]' : 'text-[#15191E]'
              }`}
            >
              Email Address
            </label>
            <div className="relative">
              <Mail
                className={`absolute left-3.5 top-3.5 h-4 w-4 ${
                  isDark ? 'text-[#91A8BF]' : 'text-[#637083]'
                }`}
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className={`w-full rounded-[11px] py-3 pl-10 pr-4 text-sm transition focus:outline-none ${
                  isDark
                    ? 'bg-[#070E19] border border-[#1B3F57] text-[#F3F7FC] placeholder-[#91A8BF]/60 focus:ring-2 focus:ring-[#2BDCC6] focus:border-[#2BDCC6]'
                    : 'bg-[#E3E7ED] border border-[#CCD3DE] text-[#15191E] placeholder-[#637083] focus:ring-2 focus:ring-[#245C73] focus:border-[#245C73]'
                }`}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              className={`block text-xs font-bold ${
                isDark ? 'text-[#F3F7FC]' : 'text-[#15191E]'
              }`}
            >
              Password
            </label>
            <div className="relative">
              <Lock
                className={`absolute left-3.5 top-3.5 h-4 w-4 ${
                  isDark ? 'text-[#91A8BF]' : 'text-[#637083]'
                }`}
              />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={`w-full rounded-[11px] py-3 pl-10 pr-4 text-sm transition focus:outline-none ${
                  isDark
                    ? 'bg-[#070E19] border border-[#1B3F57] text-[#F3F7FC] placeholder-[#91A8BF]/60 focus:ring-2 focus:ring-[#2BDCC6] focus:border-[#2BDCC6]'
                    : 'bg-[#E3E7ED] border border-[#CCD3DE] text-[#15191E] placeholder-[#637083] focus:ring-2 focus:ring-[#245C73] focus:border-[#245C73]'
                }`}
              />
            </div>
          </div>

          {/* Primary Submit CTA Button */}
          <button
            type="submit"
            disabled={loading}
            className={`w-full mt-3 font-bold py-3.5 rounded-[12px] text-sm transition-all duration-150 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] ${
              isDark
                ? 'bg-gradient-to-r from-[#00BF8F] to-[#00D6BF] hover:brightness-105 text-[#060B15] shadow-lg shadow-[#00BF8F]/25'
                : 'bg-[#111317] hover:bg-[#282D34] text-white shadow-md'
            }`}
          >
            {loading ? (
              <span
                className={`inline-block h-4 w-4 border-2 border-t-transparent rounded-full animate-spin ${
                  isDark ? 'border-[#060B15]' : 'border-white'
                }`}
              />
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>
                  {isRegister ? 'Create Owner Account' : 'Sign In to Dinfolio'}
                </span>
              </>
            )}
          </button>
        </form>

        {/* Mobile-Only Responsive Domain Badges (< 1024px) */}
        <div
          className={`flex lg:hidden flex-wrap items-center justify-center gap-2 pt-6 mt-6 border-t text-[11px] font-semibold ${
            isDark
              ? 'border-[#1B3F57]/60 text-[#91A8BF]'
              : 'border-[#CCD3DE] text-[#4F5B6A]'
          }`}
        >
          <span
            className={`px-2.5 py-1 rounded-full flex items-center gap-1 border ${
              isDark
                ? 'bg-[#070E19] border-[#00CAA7]/40 text-[#00CAA7]'
                : 'bg-[#DCEBE6] border-[#245D51]/30 text-[#245D51]'
            }`}
          >
            <IndianRupee className="h-3 w-3" /> Expenses
          </span>
          <span
            className={`px-2.5 py-1 rounded-full flex items-center gap-1 border ${
              isDark
                ? 'bg-[#070E19] border-[#09B7F3]/40 text-[#09B7F3]'
                : 'bg-[#DAE7F0] border-[#2D5F84]/30 text-[#2D5F84]'
            }`}
          >
            <CalendarCheck className="h-3 w-3" /> Activities
          </span>
          <span
            className={`px-2.5 py-1 rounded-full flex items-center gap-1 border ${
              isDark
                ? 'bg-[#070E19] border-[#818cf8]/40 text-[#818cf8]'
                : 'bg-[#E5E0F1] border-[#685AA4]/30 text-[#685AA4]'
            }`}
          >
            <Dumbbell className="h-3 w-3" /> Health
          </span>
          <span
            className={`px-2.5 py-1 rounded-full flex items-center gap-1 border ${
              isDark
                ? 'bg-[#070E19] border-[#F4B340]/40 text-[#F4B340]'
                : 'bg-[#F0E5D8] border-[#885D2E]/30 text-[#885D2E]'
            }`}
          >
            <BookOpen className="h-3 w-3" /> Learning
          </span>
          <span
            className={`px-2.5 py-1 rounded-full flex items-center gap-1 border ${
              isDark
                ? 'bg-[#070E19] border-[#A64DFA]/40 text-[#A64DFA]'
                : 'bg-[#F0DFE6] border-[#93445D]/30 text-[#93445D]'
            }`}
          >
            <Target className="h-3 w-3" /> Habits
          </span>
        </div>
      </div>
    </div>
  );
}
