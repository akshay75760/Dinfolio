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
} from 'lucide-react';
import apiClient from '../api/apiClient';

const LOG_TAGS = ['WORK', 'LEARNING', 'HEALTH', 'PERSONAL'];

export default function TodayDashboardPage() {
  const queryClient = useQueryClient();
  const user = JSON.parse(localStorage.getItem('dinfolio_user') || '{}');

  // Quick Activity Log Form State
  const [logSummary, setLogSummary] = useState('');
  const [logTag, setLogTag] = useState('WORK');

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
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
    },
    onError: (err) => {
      setBudgetError(err.response?.data?.detail || 'Failed to update monthly budget');
    },
  });

  const handleLogSubmit = (e) => {
    e.preventDefault();
    if (!logSummary.trim()) return;
    createLogMutation.mutate({
      tag: logTag,
      summary: logSummary.trim(),
    });
  };

  const handleBudgetSubmit = (e) => {
    e.preventDefault();
    setBudgetError('');
    const parsed = parseFloat(newBudget);
    if (isNaN(parsed) || parsed < 0) {
      setBudgetError('Please enter a valid positive number for monthly budget');
      return;
    }
    updateBudgetMutation.mutate(parsed);
  };

  const finance = data?.finance || {};
  const targets = data?.targets || { items: [] };
  const todayLogs = data?.todayLogs || [];
  const weeklyLearning = data?.weeklyLearning || { items: [] };
  const pulse = data?.pulse || {};

  const budgetPct = finance.budgetUsedPct || 0;
  const budgetColor =
    budgetPct >= 90
      ? 'bg-rose-500'
      : budgetPct >= 75
      ? 'bg-amber-500'
      : 'bg-emerald-500';

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-slate-900 to-slate-900/80 p-5 rounded-2xl border border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-slate-100">
            Welcome back, {user.fullName || 'Champion'} 👋
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Today 5-in-1 Command Center • Complete your nightly 2-min review
          </p>
        </div>

        <div className="flex items-center gap-2">
          <NavLink
            to="/expenses"
            className="flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-3.5 py-2 rounded-xl text-xs font-bold transition shadow-md shadow-emerald-500/20"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>+ Expense</span>
          </NavLink>
        </div>
      </div>

      {/* Improvement Pulse Strip */}
      {pulse.currentTargetStreakDays !== undefined && (
        <div className="flex items-center justify-between bg-slate-900/90 border border-slate-800 px-4 py-2.5 rounded-xl text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <span className="flex items-center gap-1 font-semibold text-amber-400">
              <Flame className="h-4 w-4" />
              {pulse.currentTargetStreakDays} Day Streak
            </span>
            <span className="text-slate-600">•</span>
            <span className="text-slate-400 flex items-center gap-1">
              {pulse.monthSpendDeltaVsLastMonth < 0 ? (
                <>
                  <TrendingDown className="h-3.5 w-3.5 text-emerald-400 inline" />
                  <span className="text-emerald-400 font-medium">
                    {Math.abs(pulse.monthSpendDeltaPct).toFixed(1)}% less spend
                  </span>{' '}
                  vs last month at this date
                </>
              ) : (
                <>
                  <TrendingUp className="h-3.5 w-3.5 text-amber-400 inline" />
                  <span>
                    ₹{Math.abs(pulse.monthSpendDeltaVsLastMonth || 0).toFixed(0)} delta vs last month
                  </span>
                </>
              )}
            </span>
          </div>
        </div>
      )}

      {/* Grid of the 5 Domain Modules */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Module 1: Finance Strip */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-emerald-400">
                <Wallet className="h-4 w-4" />
                <h2 className="text-sm font-semibold text-slate-200">Finance & Budget</h2>
              </div>
              <NavLink
                to="/expenses"
                className="text-xs text-slate-400 hover:text-emerald-400 flex items-center gap-0.5"
              >
                Details <ArrowUpRight className="h-3 w-3" />
              </NavLink>
            </div>

            <div className="flex items-baseline justify-between mt-2">
              <div>
                <p className="text-xs text-slate-500">Today's Spend</p>
                <p className="text-2xl font-bold text-slate-100 mt-0.5">
                  ₹{Number(finance.todayTotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Month Total</p>
                <p className="text-sm font-semibold text-slate-300 mt-0.5">
                  ₹{Number(finance.monthTotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800/60">
            <div className="flex justify-between items-center text-xs text-slate-400 mb-1">
              <div className="flex items-center gap-1.5">
                <span>Budget: ₹{Number(finance.monthlyBudget || 0).toLocaleString('en-IN')}</span>
                <button
                  onClick={() => {
                    setNewBudget(finance.monthlyBudget ? String(finance.monthlyBudget) : '0');
                    setIsBudgetModalOpen(true);
                  }}
                  className="text-emerald-400 hover:text-emerald-300 text-[10px] font-semibold flex items-center gap-0.5"
                >
                  <Edit2 className="h-2.5 w-2.5" /> Edit
                </button>
              </div>
              <span className="font-semibold text-slate-200">{budgetPct.toFixed(1)}%</span>
            </div>
            <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${budgetColor}`}
                style={{ width: `${Math.min(budgetPct, 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Module 2: Daily Minimal Targets */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-teal-400">
                <CheckSquare className="h-4 w-4" />
                <h2 className="text-sm font-semibold text-slate-200">Daily Minimal Targets</h2>
              </div>
              <NavLink
                to="/targets"
                className="text-xs text-slate-400 hover:text-teal-400 flex items-center gap-0.5"
              >
                Manage <ArrowUpRight className="h-3 w-3" />
              </NavLink>
            </div>

            <div className="flex justify-between items-center mb-3">
              <span className="text-xs text-slate-400">1-Tap Nightly Checklist</span>
              <span className="text-xs font-semibold text-teal-400">
                {targets.completedCount || 0} / {targets.totalActiveCount || 0} Done ({targets.completionPct || 0}%)
              </span>
            </div>

            {isLoading ? (
              <div className="py-4 text-center text-xs text-slate-500 animate-pulse">Loading habits...</div>
            ) : !targets.items?.length ? (
              <div className="py-6 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
                No habits scheduled for today. Visit Targets tab to manage commitments!
              </div>
            ) : (
              <div className="space-y-1.5">
                {targets.items.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => toggleMutation.mutate(item.id)}
                    className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition select-none text-xs ${
                      item.completed
                        ? 'bg-teal-500/10 border-teal-500/30 text-slate-300'
                        : 'bg-slate-950 border-slate-800 hover:border-slate-700 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`h-4 w-4 rounded flex items-center justify-center border transition ${
                          item.completed
                            ? 'bg-teal-500 border-teal-400 text-slate-950'
                            : 'border-slate-700 bg-slate-900'
                        }`}
                      >
                        {item.completed && <Check className="h-3 w-3 stroke-[3]" />}
                      </div>
                      <span className={item.completed ? 'line-through text-slate-500' : ''}>
                        {item.title}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Module 3: Daily Activity Log ("What I Did Today") */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-cyan-400">
                <Clock className="h-4 w-4" />
                <h2 className="text-sm font-semibold text-slate-200">What I Did Today</h2>
              </div>
              <span className="text-xs text-slate-500">{todayLogs.length} entries</span>
            </div>

            {/* Inline Quick-Add Form */}
            <form onSubmit={handleLogSubmit} className="mb-4 flex gap-1.5">
              <select
                value={logTag}
                onChange={(e) => setLogTag(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-cyan-400 focus:outline-none"
              >
                {LOG_TAGS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              <input
                type="text"
                required
                value={logSummary}
                onChange={(e) => setLogSummary(e.target.value)}
                placeholder="What did you accomplish? (2s quick-add)"
                className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
              />

              <button
                type="submit"
                disabled={createLogMutation.isPending}
                className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 p-2 rounded-xl transition shadow-md shadow-cyan-500/20 disabled:opacity-50"
                title="Save log"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>

            {/* Accomplishment List */}
            {!todayLogs.length ? (
              <div className="py-4 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
                No logs recorded today yet. Type what you did above!
              </div>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {todayLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-2.5 rounded-xl bg-slate-950 border border-slate-800/80 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 px-1.5 py-0.5 rounded font-semibold">
                        {log.tag}
                      </span>
                      <span className="text-slate-200">{log.summary}</span>
                    </div>

                    <button
                      onClick={() => deleteLogMutation.mutate(log.id)}
                      className="text-slate-600 hover:text-rose-400 p-1 transition"
                      title="Delete log"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Module 4: Weekly Learning Strip */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-indigo-400">
                <BookOpen className="h-4 w-4" />
                <h2 className="text-sm font-semibold text-slate-200">Active Weekly Learning</h2>
              </div>
              <NavLink
                to="/learning"
                className="text-xs text-slate-400 hover:text-indigo-400 flex items-center gap-0.5"
              >
                All Goals <ArrowUpRight className="h-3 w-3" />
              </NavLink>
            </div>

            <div className="flex justify-between items-center mb-3">
              <span className="text-xs text-slate-400">Week of {weeklyLearning.weekStartDate}</span>
              <span className="text-xs font-semibold text-indigo-400">
                {weeklyLearning.overallCoveragePct || 0}% Coverage
              </span>
            </div>

            {!weeklyLearning.items?.length ? (
              <div className="py-6 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
                No active learning items for this week. Visit Learning tab to add reading/tech goals!
              </div>
            ) : (
              <div className="space-y-2">
                {weeklyLearning.items.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-medium text-slate-200">{item.title}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {item.completedUnits} / {item.targetUnits} {item.unitLabel} •{' '}
                        <span className="text-indigo-400 font-semibold">{item.status}</span>
                      </p>
                    </div>

                    <button
                      onClick={() =>
                        learningProgressMutation.mutate({ id: item.id, delta: 1 })
                      }
                      className="px-2.5 py-1 bg-indigo-500/20 hover:bg-indigo-500/40 text-indigo-300 border border-indigo-500/40 rounded-lg text-xs font-bold transition flex items-center gap-1"
                    >
                      <Plus className="h-3 w-3" /> 1
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit Monthly Budget Modal */}
      {isBudgetModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-100">Set Monthly Budget</h3>
              <button
                onClick={() => setIsBudgetModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-200 rounded-lg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {budgetError && (
              <div className="mb-4 flex items-center gap-2 p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-400">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{budgetError}</span>
              </div>
            )}

            <form onSubmit={handleBudgetSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Monthly Expense Limit (₹)
                </label>
                <input
                  type="number"
                  step="100"
                  min="0"
                  required
                  autoFocus
                  value={newBudget}
                  onChange={(e) => setNewBudget(e.target.value)}
                  placeholder="e.g. 25000"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-lg font-bold text-slate-100 placeholder-slate-600 focus:outline-none focus:border-emerald-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  We'll alert you with color changes at 80% and 90% utilization.
                </p>
              </div>

              <button
                type="submit"
                disabled={updateBudgetMutation.isPending}
                className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2.5 rounded-xl text-sm transition shadow-lg shadow-emerald-500/20 disabled:opacity-50"
              >
                {updateBudgetMutation.isPending ? 'Updating...' : 'Save Monthly Budget'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
