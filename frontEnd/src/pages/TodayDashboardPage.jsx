import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { NavLink } from 'react-router-dom';
import {
  Wallet,
  CheckSquare,
  BookOpen,
  Clock,
  Plus,
  ArrowUpRight,
  Flame,
  Check,
  TrendingDown,
  TrendingUp,
  Send,
  Trash2,
  Edit2,
  X,
  AlertCircle,
  Sparkles,
  Calendar,
  CalendarRange,
  CalendarDays,
} from 'lucide-react';
import apiClient from '../api/apiClient';

const LOG_TAGS = ['WORK', 'LEARNING', 'HEALTH', 'PERSONAL'];
const EXPENSE_CATEGORIES = ['FOOD', 'TRAVEL', 'BILLS', 'SHOPPING', 'HEALTH', 'OTHER'];
const PAYMENT_MODES = ['UPI', 'CASH', 'CARD', 'NETBANKING'];

export default function TodayDashboardPage() {
  const queryClient = useQueryClient();
  const user = JSON.parse(localStorage.getItem('dinfolio_user') || '{}');

  const todayIst = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  // Quick Activity Log Form State
  const [logSummary, setLogSummary] = useState('');
  const [logTag, setLogTag] = useState('WORK');

  // Quick Expense Modal State
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [expAmount, setExpAmount] = useState('');
  const [expCategory, setExpCategory] = useState('FOOD');
  const [expPaymentMode, setExpPaymentMode] = useState('UPI');
  const [expNote, setExpNote] = useState('');
  const [expDate, setExpDate] = useState(todayIst);
  const [expError, setExpError] = useState('');

  // Budget Modal State
  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false);
  const [newBudget, setNewBudget] = useState('');
  const [budgetError, setBudgetError] = useState('');

  // Fetch Live Today 5-in-1 Aggregated Data
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', 'today'],
    queryFn: async () => {
      const res = await apiClient.get('/api/v1/dashboard/today');
      return res.data;
    },
  });

  // Fetch Custom + Default Expense Categories
  const { data: catData } = useQuery({
    queryKey: ['expense-categories'],
    queryFn: async () => {
      const res = await apiClient.get('/api/v1/expense-categories');
      return res.data;
    },
  });
  const expenseCategories = Array.isArray(catData?.all) ? catData.all : EXPENSE_CATEGORIES;

  // 1-Tap Target Toggle Mutation
  const toggleMutation = useMutation({
    mutationFn: async (targetId) => {
      return apiClient.put(`/api/v1/targets/${targetId}/toggle`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'today'] });
      queryClient.invalidateQueries({ queryKey: ['targets'] });
    },
  });

  // Quick Activity Log Mutation
  const createLogMutation = useMutation({
    mutationFn: async (payload) => {
      return apiClient.post('/api/v1/logs', payload);
    },
    onSuccess: () => {
      setLogSummary('');
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'today'] });
    },
  });

  // Learning Progress +1 Mutation
  const learningProgressMutation = useMutation({
    mutationFn: async ({ id, delta }) => {
      return apiClient.patch(`/api/v1/learning/${id}/progress`, { delta });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'today'] });
      queryClient.invalidateQueries({ queryKey: ['learning'] });
    },
  });

  // Delete Log Mutation
  const deleteLogMutation = useMutation({
    mutationFn: async (id) => {
      return apiClient.delete(`/api/v1/logs/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'today'] });
    },
  });

  // Quick Expense Mutation
  const createExpenseMutation = useMutation({
    mutationFn: async (payload) => {
      return apiClient.post('/api/v1/expenses', payload);
    },
    onSuccess: () => {
      setExpAmount('');
      setExpNote('');
      setExpError('');
      setIsExpenseModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (err) => {
      setExpError(err.response?.data?.detail || 'Failed to log expense.');
    },
  });

  const handleSaveExpense = (e) => {
    e.preventDefault();
    setExpError('');
    const parsed = parseFloat(expAmount);
    if (isNaN(parsed) || parsed <= 0) {
      setExpError('Please enter a valid amount greater than 0.');
      return;
    }
    createExpenseMutation.mutate({
      amount: parsed,
      category: expCategory,
      paymentMode: expPaymentMode,
      note: expNote.trim(),
      spentDate: expDate,
    });
  };

  // Update Budget Mutation
  const updateBudgetMutation = useMutation({
    mutationFn: async (budgetVal) => {
      return apiClient.patch('/api/v1/auth/budget', { monthlyBudget: budgetVal });
    },
    onSuccess: (res) => {
      const stored = JSON.parse(localStorage.getItem('dinfolio_user') || '{}');
      stored.monthlyBudget = res.data.monthlyBudget;
      localStorage.setItem('dinfolio_user', JSON.stringify(stored));
      setIsBudgetModalOpen(false);
      setBudgetError('');
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'today'] });
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
    },
    onError: (err) => {
      setBudgetError(err.response?.data?.detail || 'Failed to update budget.');
    },
  });

  const handleCreateLog = (e) => {
    e.preventDefault();
    if (!logSummary.trim()) return;
    createLogMutation.mutate({ summary: logSummary.trim(), tag: logTag });
  };

  const handleSaveBudget = (e) => {
    e.preventDefault();
    const parsed = parseFloat(newBudget);
    if (isNaN(parsed) || parsed < 0) {
      setBudgetError('Please enter a valid non-negative amount');
      return;
    }
    updateBudgetMutation.mutate(parsed);
  };

  // Safe Fallback Extraction according to TodayDashboardResponse structure
  const finance = data?.finance || {};
  const todaySpend = Number(finance.todayTotal || 0);
  const weekSpend = Number(finance.weekTotal || 0);
  const monthSpend = Number(finance.monthTotal || 0);
  const monthlyBudget = Number(finance.monthlyBudget ?? 0);
  const budgetPct = Number(
    finance.budgetUsedPct != null
      ? finance.budgetUsedPct
      : monthlyBudget > 0
      ? Math.min(Math.round((monthSpend / monthlyBudget) * 100), 100)
      : 0
  );
  const isOverBudget = monthlyBudget > 0 && monthSpend > monthlyBudget;

  const targetSummary = data?.targets || {};
  const targetItems = Array.isArray(targetSummary.items) ? targetSummary.items : [];
  const completedTargetsCount =
    targetSummary.completedCount != null
      ? targetSummary.completedCount
      : targetItems.filter((t) => t.completed).length;
  const totalTargetsCount =
    targetSummary.totalActiveCount != null
      ? targetSummary.totalActiveCount
      : targetItems.length;
  const targetsPct =
    targetSummary.completionPct != null
      ? Math.round(targetSummary.completionPct)
      : totalTargetsCount > 0
      ? Math.round((completedTargetsCount / totalTargetsCount) * 100)
      : 0;

  const logs = Array.isArray(data?.todayLogs)
    ? data.todayLogs
    : Array.isArray(data?.logs)
    ? data.logs
    : [];

  const weeklyLearning = data?.weeklyLearning || {};
  const learningItems = Array.isArray(weeklyLearning.items) ? weeklyLearning.items : [];
  const learningCoveragePct = Number(weeklyLearning.overallCoveragePct || 0);

  const pulse = data?.pulse || {};
  const currentStreak = pulse.currentTargetStreakDays || 0;
  const weeklySummary = data?.weeklySummary || null;
  const upcomingEvents = Array.isArray(data?.upcomingEvents) ? data.upcomingEvents : [];

  return (
    <div className="space-y-6">
      {/* =========================================================================
          1. UNIFIED PAGE HERO
          ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 sm:p-7 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none transition-all">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="inline-flex h-2 w-2 rounded-full bg-[#00B98B] animate-pulse" />
            <span className="text-xs font-bold uppercase tracking-wider text-[#008F7B] dark:text-emerald-400">
              Personal Command Center
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111923] dark:text-[#F3F7FC]">
            Welcome back, {user.fullName ? user.fullName.split(' ')[0] : 'Tracker'}
          </h1>
          <p className="text-xs sm:text-sm text-[#435269] dark:text-[#91A8BF] mt-1 font-medium">
            Here is your unified 5-in-1 check-in for today. Record updates in 2–3 minutes.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setExpError('');
              setIsExpenseModalOpen(true);
            }}
            className="bg-[#00B98B] hover:bg-[#059669] text-[#071C17] font-bold text-xs sm:text-sm px-4 py-2.5 rounded-[11px] shadow-sm transition active:scale-[0.99] flex items-center gap-2 cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0 text-[#071C17]" />
            <span>+ Log Expense</span>
          </button>
        </div>
      </div>

      {/* =========================================================================
          2. FOUR ALIGNED TOP KPI CARDS
          ========================================================================= */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Today's Spend */}
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-[#DCEBE6] dark:bg-emerald-500/15 flex items-center justify-center">
              <Wallet className="h-5 w-5 text-[#245D51] dark:text-emerald-400" />
            </div>
            <span className="text-[11px] font-semibold text-[#435269] dark:text-[#91A8BF]">
              Week ₹{weekSpend.toLocaleString('en-IN')} • Month ₹{monthSpend.toLocaleString('en-IN')}
            </span>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
              Today's Expenses
            </p>
            <p className="text-2xl font-black text-[#111923] dark:text-white mt-0.5 tracking-tight tabular-nums">
              ₹{todaySpend.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
          </div>
        </div>

        {/* KPI 2: Targets Done */}
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-[#F0DFE6] dark:bg-purple-500/15 flex items-center justify-center">
              <CheckSquare className="h-5 w-5 text-[#93445D] dark:text-purple-400" />
            </div>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#111317] text-white text-xs">
              {targetsPct}%
            </span>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
              Daily Targets
            </p>
            <p className="text-2xl font-black text-[#111923] dark:text-white mt-0.5 tracking-tight tabular-nums">
              {completedTargetsCount}{' '}
              <span className="text-sm font-semibold text-[#435269] dark:text-slate-500">
                / {totalTargetsCount} Done
              </span>
            </p>
          </div>
        </div>

        {/* KPI 3: Today's Activities */}
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-[#DAE7F0] dark:bg-sky-500/15 flex items-center justify-center">
              <Clock className="h-5 w-5 text-[#2D5F84] dark:text-sky-400" />
            </div>
            <span className="text-[11px] font-semibold text-[#435269] dark:text-[#91A8BF]">
              Timeline
            </span>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
              Logged Activities
            </p>
            <p className="text-2xl font-black text-[#111923] dark:text-white mt-0.5 tracking-tight tabular-nums">
              {logs.length}{' '}
              <span className="text-sm font-semibold text-[#435269] dark:text-slate-500">
                entries
              </span>
            </p>
          </div>
        </div>

        {/* KPI 4: Weekly Learning */}
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-[#F0E5D8] dark:bg-amber-500/15 flex items-center justify-center">
              <BookOpen className="h-5 w-5 text-[#885D2E] dark:text-amber-400" />
            </div>
            <NavLink
              to="/learning"
              className="text-[11px] font-semibold text-[#008F7B] dark:text-emerald-400 hover:underline flex items-center"
            >
              Details <ArrowUpRight className="h-3 w-3" />
            </NavLink>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
              Active Learning Goals
            </p>
            <p className="text-2xl font-black text-[#111923] dark:text-white mt-0.5 tracking-tight tabular-nums">
              {learningItems.length}{' '}
              <span className="text-sm font-semibold text-[#435269] dark:text-slate-500">
                this week
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* =========================================================================
          3. TWO-COLUMN WORK AREA (Finance on Left, Targets on Right)
          ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* LEFT COLUMN: Finance & Budget Overview */}
        <div className="p-6 sm:p-7 rounded-[22px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#DCEBE6] dark:bg-emerald-500/15 flex items-center justify-center">
                  <Wallet className="h-4 w-4 text-[#245D51] dark:text-emerald-400" />
                </div>
                <h2 className="text-base font-bold text-[#111923] dark:text-white">
                  Monthly Budget & Spend
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNewBudget(monthlyBudget.toString());
                  setIsBudgetModalOpen(true);
                }}
                className="text-xs font-semibold text-[#435269] dark:text-slate-400 hover:text-[#111923] dark:hover:text-white flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#CCD3DE] dark:border-slate-700 bg-[#E8EBF0] dark:bg-slate-800 transition cursor-pointer"
              >
                <Edit2 className="h-3 w-3" />
                <span>Edit Budget</span>
              </button>
            </div>

            {/* Spent vs Budget Values */}
            <div className="flex items-baseline justify-between mb-2">
              <div>
                <span className="text-xs text-[#435269] dark:text-[#91A8BF]">Spent this month:</span>
                <span className="text-xl font-black text-[#111923] dark:text-white ml-2 tabular-nums">
                  ₹{monthSpend.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="text-right">
                <span className="text-xs text-[#435269] dark:text-[#91A8BF]">Budget:</span>
                <span className="text-sm font-bold text-[#111923] dark:text-white ml-1.5 tabular-nums">
                  ₹{monthlyBudget.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-[#E3E7ED] dark:bg-slate-800 h-3 rounded-full overflow-hidden mb-2">
              <div
                className={`h-full transition-all duration-500 rounded-full ${
                  isOverBudget
                    ? 'bg-rose-500'
                    : budgetPct > 80
                    ? 'bg-amber-500'
                    : 'bg-[#00B98B]'
                }`}
                style={{ width: `${Math.min(budgetPct, 100)}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-xs text-[#435269] dark:text-[#91A8BF] font-medium">
              <span>{budgetPct}% utilized</span>
              <span>
                {monthlyBudget > 0
                  ? isOverBudget
                    ? `Over budget by ₹${(monthSpend - monthlyBudget).toLocaleString('en-IN')}`
                    : `Remaining: ₹${(monthlyBudget - monthSpend).toLocaleString('en-IN')}`
                  : 'Set a budget to track progress'}
              </span>
            </div>
          </div>

          <div className="pt-6 mt-6 border-t border-[#CCD3DE]/70 dark:border-slate-800/80 flex items-center justify-between">
            <span className="text-xs text-[#435269] dark:text-[#91A8BF] font-medium">
              Want detailed breakdown by category?
            </span>
            <NavLink
              to="/expenses"
              className="text-xs font-bold text-[#008F7B] dark:text-emerald-400 hover:underline flex items-center gap-1"
            >
              <span>View All Expenses</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </NavLink>
          </div>
        </div>

        {/* RIGHT COLUMN: Daily Minimal Targets */}
        <div className="p-6 sm:p-7 rounded-[22px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#F0DFE6] dark:bg-purple-500/15 flex items-center justify-center">
                  <CheckSquare className="h-4 w-4 text-[#93445D] dark:text-purple-400" />
                </div>
                <h2 className="text-base font-bold text-[#111923] dark:text-white">
                  Today's Non-Negotiable Habits
                </h2>
              </div>
              <NavLink
                to="/targets"
                className="text-xs font-semibold text-[#435269] dark:text-slate-400 hover:text-[#111923] dark:hover:text-white flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#CCD3DE] dark:border-slate-700 bg-[#E8EBF0] dark:bg-slate-800 transition"
              >
                <span>Manage</span>
                <ArrowUpRight className="h-3 w-3" />
              </NavLink>
            </div>

            {/* Target List */}
            {targetItems.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#5E6B7C] dark:text-slate-500 border border-dashed border-[#CCD3DE] dark:border-slate-800 rounded-xl">
                No active targets configured for today.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {targetItems.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleMutation.mutate(t.id)}
                    className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all text-left cursor-pointer ${
                      t.completed
                        ? 'bg-[#E3E7ED]/70 dark:bg-slate-800/60 border-[#CCD3DE] dark:border-slate-700 text-[#435269] dark:text-slate-400 line-through'
                        : 'bg-[#F7F9FB] dark:bg-slate-950/80 border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white hover:border-[#00B98B]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`h-5 w-5 rounded-md flex items-center justify-center border transition shrink-0 ${
                          t.completed
                            ? 'bg-[#00B98B] border-[#00B98B] text-white'
                            : 'border-[#BCC8D4] dark:border-slate-600 bg-white dark:bg-slate-900'
                        }`}
                      >
                        {t.completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </div>
                      <span className="text-sm font-semibold truncate">{t.title}</span>
                    </div>

                    {t.category && (
                      <span className="text-[10px] font-semibold text-[#435269] dark:text-slate-400 bg-[#E3E7ED] dark:bg-slate-800 px-2 py-0.5 rounded border border-[#CCD3DE] dark:border-slate-700 shrink-0">
                        {t.category}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 mt-4 border-t border-[#CCD3DE]/70 dark:border-slate-800/80 text-[11px] text-[#435269] dark:text-[#91A8BF] font-medium flex items-center justify-between">
            <span>Tap any habit to immediately mark done or undone.</span>
            <span className="font-bold text-[#111923] dark:text-white">
              {completedTargetsCount} of {totalTargetsCount} completed
            </span>
          </div>
        </div>
      </div>

      {/* =========================================================================
          4. SECOND ROW: WHAT I DID TODAY + ACTIVE WEEKLY LEARNING
          ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* LEFT: Quick Activity Log ("What I Did Today") */}
        <div className="p-6 sm:p-7 rounded-[22px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#DAE7F0] dark:bg-sky-500/15 flex items-center justify-center">
                  <Clock className="h-4 w-4 text-[#2D5F84] dark:text-sky-400" />
                </div>
                <h2 className="text-base font-bold text-[#111923] dark:text-white">
                  What I Accomplished Today
                </h2>
              </div>
              <span className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
                {logs.length} logged
              </span>
            </div>

            {/* Quick Add Form */}
            <form onSubmit={handleCreateLog} className="space-y-3 mb-5">
              <div className="flex gap-1.5 flex-wrap">
                {LOG_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setLogTag(tag)}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition cursor-pointer ${
                      logTag === tag
                        ? 'bg-[#111317] text-white border-[#111317]'
                        : 'bg-[#E3E7ED] dark:bg-slate-800 text-[#435269] dark:text-slate-400 border-[#CCD3DE] dark:border-slate-700 hover:text-[#111923]'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={logSummary}
                  onChange={(e) => setLogSummary(e.target.value)}
                  placeholder="e.g. Completed API refactor & Docker deploy"
                  className="flex-1 bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-[#111923] dark:text-white placeholder-[#637083] dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#245C73] focus:border-[#245C73]"
                />
                <button
                  type="submit"
                  disabled={!logSummary.trim() || createLogMutation.isPending}
                  className="bg-[#111317] hover:bg-[#282D34] text-white font-bold text-xs px-4 py-2.5 rounded-xl transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Log</span>
                </button>
              </div>
            </form>

            {/* Recent Log Items */}
            {logs.length === 0 ? (
              <div className="py-7 text-center text-xs text-[#5E6B7C] dark:text-slate-500 border border-dashed border-[#CCD3DE] dark:border-slate-800 rounded-xl">
                No entries logged yet today. Jot down what you accomplished!
              </div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#F7F9FB] dark:bg-slate-950/70 border border-[#CCD3DE] dark:border-slate-800 text-xs"
                  >
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#E3E7ED] dark:bg-slate-800 text-[#435269] dark:text-slate-300 shrink-0">
                        {log.tag}
                      </span>
                      <span className="font-medium text-[#111923] dark:text-slate-200 truncate">
                        {log.summary}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteLogMutation.mutate(log.id)}
                      className="text-[#637083] hover:text-rose-500 p-1 rounded transition cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: Active Weekly Learning */}
        <div className="p-6 sm:p-7 rounded-[22px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#F0E5D8] dark:bg-amber-500/15 flex items-center justify-center">
                  <BookOpen className="h-4 w-4 text-[#885D2E] dark:text-amber-400" />
                </div>
                <h2 className="text-base font-bold text-[#111923] dark:text-white">
                  Active Weekly Learning
                </h2>
              </div>
              <NavLink
                to="/learning"
                className="text-xs font-semibold text-[#435269] dark:text-slate-400 hover:text-[#111923] dark:hover:text-white flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#CCD3DE] dark:border-slate-700 bg-[#E8EBF0] dark:bg-slate-800 transition"
              >
                <span>View All</span>
                <ArrowUpRight className="h-3 w-3" />
              </NavLink>
            </div>

            {learningItems.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#5E6B7C] dark:text-slate-500 border border-dashed border-[#CCD3DE] dark:border-slate-800 rounded-xl">
                No active learning goals tracked this week.
              </div>
            ) : (
              <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                {learningItems.map((item) => {
                  const pct =
                    item.targetUnits > 0
                      ? Math.min(Math.round((item.completedUnits / item.targetUnits) * 100), 100)
                      : 0;
                  return (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl bg-[#F7F9FB] dark:bg-slate-950/70 border border-[#CCD3DE] dark:border-slate-800"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="overflow-hidden">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F0E5D8] dark:bg-amber-500/20 text-[#885D2E] dark:text-amber-300 mr-2">
                            {item.itemType}
                          </span>
                          <span className="text-xs sm:text-sm font-bold text-[#111923] dark:text-white">
                            {item.title}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => learningProgressMutation.mutate({ id: item.id, delta: 1 })}
                          className="bg-[#00B98B] hover:bg-[#059669] text-[#071C17] text-xs font-black px-2.5 py-1 rounded-lg shadow-sm transition active:scale-[0.97] cursor-pointer"
                        >
                          +1 {item.unitLabel}
                        </button>
                      </div>

                      {/* Progress Bar */}
                      <div className="w-full bg-[#E3E7ED] dark:bg-slate-800 h-2 rounded-full overflow-hidden mb-1">
                        <div
                          className="bg-[#00B98B] h-full transition-all duration-300 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[11px] font-medium text-[#435269] dark:text-[#91A8BF]">
                        <span>
                          {item.completedUnits} / {item.targetUnits} {item.unitLabel}
                        </span>
                        <span className="font-bold text-[#111923] dark:text-white">{pct}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* =========================================================================
          5. COMPACT WEEKLY LIFE SUMMARY CARD
          ========================================================================= */}
      {weeklySummary && (
        <div className="p-5 sm:p-6 rounded-[22px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#DCEBE6] dark:bg-emerald-500/15 flex items-center justify-center">
                <CalendarRange className="h-4 w-4 text-[#245D51] dark:text-emerald-400" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#111923] dark:text-white">
                  This Week Snapshot
                </h2>
                <p className="text-[11px] text-[#435269] dark:text-[#91A8BF]">
                  {weeklySummary.weekStartDate} to {weeklySummary.weekEndDate}
                </p>
              </div>
            </div>

            <NavLink
              to="/targets?tab=weekly"
              className="text-xs font-bold text-[#008F7B] dark:text-[#00CAA7] hover:underline flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#CCD3DE] dark:border-slate-700 bg-[#E8EBF0] dark:bg-slate-800"
            >
              <span>Open Weekly Report &amp; Review</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </NavLink>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-3 rounded-xl bg-[#E5E9F0] dark:bg-slate-950/70 border border-[#CCD3DE]/70 dark:border-slate-800">
              <p className="text-[10px] font-bold text-[#435269] dark:text-slate-400">Weekly Spend</p>
              <p className="text-sm font-black text-[#111923] dark:text-white tabular-nums mt-0.5">
                ₹{Number(weeklySummary.weeklyExpense || 0).toLocaleString('en-IN')}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#E5E9F0] dark:bg-slate-950/70 border border-[#CCD3DE]/70 dark:border-slate-800">
              <p className="text-[10px] font-bold text-[#435269] dark:text-slate-400">Habit Consistency</p>
              <p className="text-sm font-black text-[#008F7B] dark:text-[#00CAA7] tabular-nums mt-0.5">
                {Number(weeklySummary.habitCompletionPct || 0).toFixed(1)}%
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#E5E9F0] dark:bg-slate-950/70 border border-[#CCD3DE]/70 dark:border-slate-800">
              <p className="text-[10px] font-bold text-[#435269] dark:text-slate-400">Activities</p>
              <p className="text-sm font-black text-[#111923] dark:text-white tabular-nums mt-0.5">
                {weeklySummary.totalActivitiesLogged || 0} logged
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#E5E9F0] dark:bg-slate-950/70 border border-[#CCD3DE]/70 dark:border-slate-800">
              <p className="text-[10px] font-bold text-[#435269] dark:text-slate-400">Learning</p>
              <p className="text-sm font-black text-[#111923] dark:text-white tabular-nums mt-0.5">
                {Number(weeklySummary.learningCompletionPct || 0).toFixed(1)}%
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 p-3 rounded-xl bg-[#E5E9F0] dark:bg-slate-950/70 border border-[#CCD3DE]/70 dark:border-slate-800">
              <p className="text-[10px] font-bold text-[#435269] dark:text-slate-400">Net Savings</p>
              <p className="text-sm font-black text-[#008F7B] dark:text-[#00CAA7] tabular-nums mt-0.5">
                ₹{Number(weeklySummary.netSavings || 0).toLocaleString('en-IN')}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          6. UPCOMING EVENTS & PAYMENT DEADLINES (NEXT 7 DAYS)
          ========================================================================= */}
      <div className="p-5 sm:p-6 rounded-[22px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#DAE7F0] dark:bg-sky-500/15 flex items-center justify-center">
              <CalendarDays className="h-4 w-4 text-[#2D5F84] dark:text-sky-400" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#111923] dark:text-white">
                Upcoming Events &amp; Deadlines (Next 7 Days)
              </h2>
              <p className="text-[11px] text-[#435269] dark:text-[#91A8BF]">
                Bills, EMIs, dues, learning deadlines &amp; personal schedule
              </p>
            </div>
          </div>

          <NavLink
            to="/dues?tab=calendar"
            className="text-xs font-bold text-[#008F7B] dark:text-[#00CAA7] hover:underline flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#CCD3DE] dark:border-slate-700 bg-[#E8EBF0] dark:bg-slate-800"
          >
            <span>Open Calendar</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </NavLink>
        </div>

        {upcomingEvents.length === 0 ? (
          <p className="text-xs text-[#435269] dark:text-slate-400 py-3">
            No pending deadlines or upcoming events in the next 7 days.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {upcomingEvents.map((ev) => (
              <NavLink
                key={ev.eventId}
                to="/dues?tab=calendar"
                className="p-3.5 rounded-xl bg-[#E5E9F0] dark:bg-slate-950/70 border border-[#CCD3DE] dark:border-slate-800 hover:border-[#00B98B] transition flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#DAE7F0] dark:bg-slate-800 text-[#2D5F84] dark:text-sky-300">
                    {ev.sourceModule.replace('_', ' ')}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      ev.status === 'OVERDUE'
                        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                        : 'bg-[#CDEFE4] text-[#006C60] dark:bg-emerald-500/20 dark:text-emerald-300'
                    }`}
                  >
                    {ev.status}
                  </span>
                </div>
                <p className="text-xs font-extrabold text-[#111923] dark:text-white truncate">
                  {ev.title}
                </p>
                <div className="flex items-center justify-between text-[11px] text-[#435269] dark:text-slate-400">
                  <span>{ev.startDate}</span>
                  {ev.amount !== null && ev.amount !== undefined && (
                    <span className="font-bold text-[#111923] dark:text-slate-200 tabular-nums">
                      ₹{Number(ev.amount).toLocaleString('en-IN')}
                    </span>
                  )}
                </div>
              </NavLink>
            ))}
          </div>
        )}
      </div>

      {/* =========================================================================
          BUDGET EDIT MODAL
          ========================================================================= */}
      {isBudgetModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#111923] dark:text-white">
                Set Monthly Budget
              </h3>
              <button
                type="button"
                onClick={() => setIsBudgetModalOpen(false)}
                className="text-[#637083] hover:text-[#111923] p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {budgetError && (
              <div className="mb-3 p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-1.5">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{budgetError}</span>
              </div>
            )}

            <form onSubmit={handleSaveBudget} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#435269] dark:text-slate-300 mb-1.5">
                  Monthly Budget Amount (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={newBudget}
                  onChange={(e) => setNewBudget(e.target.value)}
                  placeholder="e.g. 25000"
                  className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2.5 px-3.5 text-sm text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsBudgetModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#E8EBF0] dark:bg-slate-800 text-[#435269] dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateBudgetMutation.isPending}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-[#00B98B] hover:bg-[#059669] text-[#071C17] shadow-sm cursor-pointer"
                >
                  Save Budget
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          QUICK LOG EXPENSE MODAL (ON TODAY PAGE)
          ========================================================================= */}
      {isExpenseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[22px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#111923] dark:text-white">
                Quick Log Expense
              </h3>
              <button
                type="button"
                onClick={() => setIsExpenseModalOpen(false)}
                className="text-[#637083] hover:text-[#111923] p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {expError && (
              <div className="mb-3 p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-1.5">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{expError}</span>
              </div>
            )}

            <form onSubmit={handleSaveExpense} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1.5">
                  Amount (₹) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  autoFocus
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="e.g. 250.00"
                  className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2.5 px-3.5 text-sm font-semibold text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1.5">
                  Category *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {expenseCategories.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setExpCategory(c)}
                      className={`py-2 px-2 text-xs font-bold rounded-[11px] border transition cursor-pointer ${
                        expCategory === c
                          ? 'bg-[#00B98B] text-[#071C17] border-[#00B98B] shadow-sm'
                          : 'bg-[#E3E7ED] dark:bg-slate-950 text-[#435269] dark:text-slate-400 border-[#CCD3DE] dark:border-slate-800'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1.5">
                  Payment Mode *
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {PAYMENT_MODES.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setExpPaymentMode(m)}
                      className={`py-2 px-1 text-[11px] font-bold rounded-[11px] border transition cursor-pointer ${
                        expPaymentMode === m
                          ? 'bg-[#111317] text-white dark:bg-teal-500 dark:text-slate-950 border-[#111317]'
                          : 'bg-[#E3E7ED] dark:bg-slate-950 text-[#435269] dark:text-slate-400 border-[#CCD3DE] dark:border-slate-800'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1.5">
                    Date (IST)
                  </label>
                  <input
                    type="date"
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-xs font-semibold text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1.5">
                    Note
                  </label>
                  <input
                    type="text"
                    value={expNote}
                    onChange={(e) => setExpNote(e.target.value)}
                    placeholder="e.g. Lunch"
                    className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-xs text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsExpenseModalOpen(false)}
                  className="px-4 py-2.5 text-xs font-semibold rounded-xl bg-[#E8EBF0] dark:bg-slate-800 text-[#435269] dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createExpenseMutation.isPending}
                  className="px-5 py-2.5 text-xs font-bold rounded-xl bg-[#00B98B] hover:bg-[#059669] text-[#071C17] shadow-sm cursor-pointer"
                >
                  {createExpenseMutation.isPending ? 'Saving...' : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
