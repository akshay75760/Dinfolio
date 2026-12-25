import React, { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Download,
  TrendingUp,
  TrendingDown,
  CheckSquare,
  BookOpen,
  PiggyBank,
  Clock,
  Award,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Star,
  History,
  Save,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import apiClient from '../api/apiClient';
import { useTheme } from '../context/ThemeContext';

function getTodayIstDateString() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function getMondayOfDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + diffToMonday);
  return dt.toISOString().slice(0, 10);
}

function shiftDateDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function formatShortDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(dt);
}

function formatDayName(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(dt);
}

export default function WeeklyReviewPage({ embedded = false, exportTrigger = 0 }) {
  const { isDark } = useTheme();
  const queryClient = useQueryClient();

  const currentWeekMonday = getMondayOfDate(getTodayIstDateString());
  const [selectedWeekStart, setSelectedWeekStart] = useState(currentWeekMonday);
  const [downloading, setDownloading] = useState(false);

  // Personal Reflection Form State
  const [wentWell, setWentWell] = useState('');
  const [lessonsLearned, setLessonsLearned] = useState('');
  const [challenges, setChallenges] = useState('');
  const [improvements, setImprovements] = useState('');
  const [nextWeekPriorities, setNextWeekPriorities] = useState('');
  const [personalNotes, setPersonalNotes] = useState('');
  const [satisfactionRating, setSatisfactionRating] = useState(null);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['weekly-review', selectedWeekStart],
    queryFn: async () => {
      const res = await apiClient.get('/api/v1/weekly-review', {
        params: { weekStart: selectedWeekStart },
      });
      return res.data;
    },
  });

  const { data: historyData } = useQuery({
    queryKey: ['weekly-review-history'],
    queryFn: async () => {
      const res = await apiClient.get('/api/v1/weekly-review/history');
      return res.data;
    },
  });

  useEffect(() => {
    const rev = data?.review;
    setWentWell(rev?.wentWell || '');
    setLessonsLearned(rev?.lessonsLearned || '');
    setChallenges(rev?.challenges || '');
    setImprovements(rev?.improvements || '');
    setNextWeekPriorities(rev?.nextWeekPriorities || '');
    setPersonalNotes(rev?.personalNotes || '');
    setSatisfactionRating(rev?.satisfactionRating ?? null);
    setSaveMessage('');
    setSaveError('');
  }, [data?.review, selectedWeekStart]);

  const saveReviewMutation = useMutation({
    mutationFn: async (payload) => apiClient.put('/api/v1/weekly-review/reflection', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['weekly-review', selectedWeekStart] });
      queryClient.invalidateQueries({ queryKey: ['weekly-review-history'] });
      setSaveMessage('Weekly review saved successfully.');
      setSaveError('');
    },
    onError: (err) => {
      setSaveError(err.response?.data?.detail || 'Failed to save weekly review.');
      setSaveMessage('');
    },
  });

  const handleSaveReview = (e) => {
    e.preventDefault();
    setSaveMessage('');
    setSaveError('');
    saveReviewMutation.mutate({
      weekStartDate: selectedWeekStart,
      wentWell,
      lessonsLearned,
      challenges,
      improvements,
      nextWeekPriorities,
      personalNotes,
      satisfactionRating,
    });
  };

  const handleExportCsv = async () => {
    try {
      setDownloading(true);
      const res = await apiClient.get('/api/v1/weekly-review/export', {
        params: { weekStart: selectedWeekStart },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `dinfolio_weekly_report_${selectedWeekStart}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  useEffect(() => {
    if (exportTrigger > 0) {
      handleExportCsv();
    }
  }, [exportTrigger]);

  const report = data?.report || {};
  const weekEnd = report.weekEndDate || shiftDateDays(selectedWeekStart, 6);
  const dailyTrend = Array.isArray(report.dailyExpenseTrend)
    ? report.dailyExpenseTrend.map((d) => ({
        ...d,
        dayLabel: formatDayName(d.date),
        amountNum: Number(d.dailyTotal || 0),
      }))
    : [];
  const categoryBreakdown = Array.isArray(report.categoryBreakdown) ? report.categoryBreakdown : [];
  const habitBreakdown = Array.isArray(report.habitBreakdown) ? report.habitBreakdown : [];
  const activityBreakdown = Array.isArray(report.activityBreakdown) ? report.activityBreakdown : [];
  const learningItems = Array.isArray(report.learningItems) ? report.learningItems : [];
  const achievements = Array.isArray(report.keyAchievements) ? report.keyAchievements : [];
  const attentionAreas = Array.isArray(report.attentionAreas) ? report.attentionAreas : [];
  const reviewHistory = Array.isArray(historyData) ? historyData : [];

  const formatMoney = (val) =>
    Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const expenseChangePct = report.expenseChangePct;

  return (
    <div className="space-y-6">
      {/* Header & Week Navigation Bar */}
      <div
        className={`flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none ${
          embedded ? 'p-4 sm:p-5' : 'p-6 sm:p-7'
        }`}
      >
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <div className="w-8 h-8 rounded-lg bg-[#DCEBE6] dark:bg-emerald-500/15 flex items-center justify-center">
              <CalendarRange className="h-4 w-4 text-[#245D51] dark:text-emerald-400" />
            </div>
            {embedded ? (
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-[#111923] dark:text-[#F3F7FC]">
                Weekly Life Report &amp; Review
              </h2>
            ) : (
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111923] dark:text-[#F3F7FC]">
                Weekly Life Report &amp; Review
              </h1>
            )}
          </div>
          <p className="text-xs sm:text-sm text-[#435269] dark:text-[#91A8BF] font-medium">
            {formatShortDate(selectedWeekStart)} – {formatShortDate(weekEnd)} ({selectedWeekStart})
            {report.currentWeek && (
              <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#CDEFE4] text-[#006C60] dark:bg-emerald-500/20 dark:text-emerald-300">
                This Week • Day {report.elapsedDays || 1} of 7
              </span>
            )}
            {report.futureWeek && (
              <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                Upcoming Week
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedWeekStart(shiftDateDays(selectedWeekStart, -7))}
            className="px-3 py-2 rounded-[10px] text-xs font-bold bg-[#E3E7ED] dark:bg-slate-800 hover:bg-[#D7DCE4] dark:hover:bg-slate-700 text-[#111923] dark:text-slate-100 border border-[#CCD3DE] dark:border-slate-700 flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Previous Week</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedWeekStart(currentWeekMonday)}
            className={`px-3.5 py-2 rounded-[10px] text-xs font-bold border transition cursor-pointer ${
              selectedWeekStart === currentWeekMonday
                ? 'bg-[#111317] text-white border-[#111317] dark:bg-[#00CAA7] dark:text-[#042F2E] dark:border-[#00CAA7]'
                : 'bg-[#E3E7ED] dark:bg-slate-800 text-[#111923] dark:text-slate-100 border-[#CCD3DE] dark:border-slate-700'
            }`}
          >
            This Week
          </button>

          <button
            type="button"
            onClick={() => setSelectedWeekStart(shiftDateDays(selectedWeekStart, 7))}
            className="px-3 py-2 rounded-[10px] text-xs font-bold bg-[#E3E7ED] dark:bg-slate-800 hover:bg-[#D7DCE4] dark:hover:bg-slate-700 text-[#111923] dark:text-slate-100 border border-[#CCD3DE] dark:border-slate-700 flex items-center gap-1 cursor-pointer"
          >
            <span>Next Week</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>

          {!embedded && (
            <button
              type="button"
              disabled={downloading}
              onClick={handleExportCsv}
              className="px-3.5 py-2 rounded-[10px] text-xs font-bold bg-[#00B98B] hover:bg-[#059669] disabled:opacity-50 text-[#071C17] flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{downloading ? 'Exporting...' : 'Export CSV'}</span>
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="p-12 text-center rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 text-sm text-[#435269] dark:text-slate-400">
          Compiling weekly life report...
        </div>
      ) : (
        <>
          {/* Section 1: KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Expenses Card */}
            <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#435269] dark:text-[#91A8BF]">Weekly Expenses</span>
                {expenseChangePct !== null && expenseChangePct !== undefined && (
                  <span
                    className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      expenseChangePct <= 0
                        ? 'bg-[#CDEFE4] text-[#006C60] dark:bg-emerald-500/20 dark:text-emerald-300'
                        : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {expenseChangePct <= 0 ? (
                      <TrendingDown className="h-3 w-3" />
                    ) : (
                      <TrendingUp className="h-3 w-3" />
                    )}
                    {expenseChangePct > 0 ? '+' : ''}
                    {expenseChangePct}% vs prev
                  </span>
                )}
              </div>
              <p className="text-2xl sm:text-3xl font-black text-[#111923] dark:text-white tabular-nums">
                ₹{formatMoney(report.totalExpense)}
              </p>
              <p className="text-[11px] text-[#435269] dark:text-[#91A8BF]">
                Daily avg ₹{formatMoney(report.dailyAverageExpense)} • Top:{' '}
                <strong>{report.highestSpendingCategory || 'None'}</strong>
              </p>
            </div>

            {/* Habits Card */}
            <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#435269] dark:text-[#91A8BF]">Habits Consistency</span>
                <CheckSquare className="h-4 w-4 text-[#008F7B] dark:text-[#00CAA7]" />
              </div>
              <p className="text-2xl sm:text-3xl font-black text-[#008F7B] dark:text-[#00CAA7] tabular-nums">
                {Number(report.habitCompletionPct || 0).toFixed(1)}%
              </p>
              <p className="text-[11px] text-[#435269] dark:text-[#91A8BF]">
                {report.totalCompletedHabits || 0} / {report.totalScheduledHabits || 0} scheduled completed
              </p>
            </div>

            {/* Activities & Learning Card */}
            <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#435269] dark:text-[#91A8BF]">Logs &amp; Learning</span>
                <BookOpen className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              </div>
              <p className="text-2xl sm:text-3xl font-black text-[#111923] dark:text-white tabular-nums">
                {report.totalActivitiesLogged || 0}{' '}
                <span className="text-sm font-bold text-[#435269] dark:text-slate-400">logs</span>
              </p>
              <p className="text-[11px] text-[#435269] dark:text-[#91A8BF]">
                Learning: <strong>{Number(report.learningCompletionPct || 0).toFixed(1)}%</strong> ({report.completedLearningGoals || 0}/
                {report.learningGoalCount || 0} done)
              </p>
            </div>

            {/* Savings Activity Card */}
            <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#435269] dark:text-[#91A8BF]">Weekly Net Savings</span>
                <PiggyBank className="h-4 w-4 text-[#008F7B] dark:text-[#00CAA7]" />
              </div>
              <p
                className={`text-2xl sm:text-3xl font-black tabular-nums ${
                  Number(report.netSavings || 0) >= 0
                    ? 'text-[#008F7B] dark:text-[#00CAA7]'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {Number(report.netSavings || 0) < 0 ? '-' : ''}₹{formatMoney(Math.abs(Number(report.netSavings || 0)))}
              </p>
              <p className="text-[11px] text-[#435269] dark:text-[#91A8BF]">
                +₹{formatMoney(report.savingsContributions)} in • -₹{formatMoney(report.savingsWithdrawals)} out
              </p>
            </div>
          </div>

          {/* Section 2: Achievements & Attention Areas */}
          {(achievements.length > 0 || attentionAreas.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#00B98B]/30 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-extrabold text-[#006C60] dark:text-emerald-300">
                  <Award className="h-4 w-4" />
                  <span>Key Achievements</span>
                </div>
                {achievements.length === 0 ? (
                  <p className="text-xs text-[#435269] dark:text-slate-400">
                    Log expenses, habits, learning progress, or savings this week to unlock highlights.
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-xs text-[#111923] dark:text-slate-200">
                    {achievements.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#008F7B] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-amber-500/30 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-extrabold text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4" />
                  <span>Areas Requiring Attention</span>
                </div>
                {attentionAreas.length === 0 ? (
                  <p className="text-xs text-[#435269] dark:text-slate-400">
                    No red flags detected for this week so far.
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-xs text-[#111923] dark:text-slate-200">
                    {attentionAreas.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <AlertCircle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* Section 3: Expense Trend Chart & Category Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 p-6 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-extrabold text-[#111923] dark:text-white">
                    Weekly Expense Trend (Mon–Sun)
                  </h2>
                  <p className="text-xs text-[#435269] dark:text-[#91A8BF]">
                    Previous comparison window: ₹{formatMoney(report.previousWeekExpense)} ({report.elapsedDays || 0} days)
                  </p>
                </div>
              </div>

              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyTrend} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={isDark ? '#1E293B' : '#CBD5E1'}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="dayLabel"
                      tick={{ fill: isDark ? '#94A3B8' : '#475569', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: isDark ? '#94A3B8' : '#475569', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val) => [`₹${formatMoney(val)}`, 'Spent']}
                      contentStyle={{
                        backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                        borderColor: isDark ? '#334155' : '#CBD5E1',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="amountNum" fill="#00B98B" radius={[8, 8, 0, 0]} maxBarSize={42} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="p-6 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 space-y-3">
              <h2 className="text-base font-extrabold text-[#111923] dark:text-white">
                Spending by Category
              </h2>
              {categoryBreakdown.length === 0 ? (
                <p className="text-xs text-[#435269] dark:text-slate-400 py-8 text-center">
                  No expenses recorded for this week.
                </p>
              ) : (
                <div className="space-y-3">
                  {categoryBreakdown.map((cat) => (
                    <div key={cat.category} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-[#111923] dark:text-slate-200">{cat.category}</span>
                        <span className="text-[#435269] dark:text-slate-300 tabular-nums">
                          ₹{formatMoney(cat.totalAmount)} ({cat.percentage}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[#DCE1E9] dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#00B98B]"
                          style={{ width: `${Math.min(100, Number(cat.percentage || 0))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Section 4: Habits, Daily Activities & Learning Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Habit Breakdown */}
            <div className="lg:col-span-2 p-6 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-[#111923] dark:text-white">
                  Habit Consistency Breakdown
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  {report.bestPerformingHabit && (
                    <span className="px-2.5 py-1 rounded-full font-bold bg-[#CDEFE4] text-[#006C60] dark:bg-emerald-500/20 dark:text-emerald-300">
                      Best: {report.bestPerformingHabit.title} ({report.bestPerformingHabit.completionPct}%)
                    </span>
                  )}
                  {report.mostMissedHabit && (
                    <span className="px-2.5 py-1 rounded-full font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400">
                      Most Missed: {report.mostMissedHabit.title} ({report.mostMissedHabit.missedCount} missed)
                    </span>
                  )}
                </div>
              </div>

              {habitBreakdown.length === 0 ? (
                <p className="text-xs text-[#435269] dark:text-slate-400 py-6 text-center">
                  No scheduled habits evaluated for this week.
                </p>
              ) : (
                <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                  {habitBreakdown.map((habit) => (
                    <div key={habit.targetId} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-[#111923] dark:text-slate-200 truncate">{habit.title}</span>
                        <span className="text-[#435269] dark:text-slate-400 tabular-nums shrink-0 ml-2">
                          {habit.completedCount}/{habit.scheduledCount} ({habit.completionPct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[#DCE1E9] dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#00B98B]"
                          style={{ width: `${Math.min(100, Number(habit.completionPct || 0))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Activity Categories & Learning */}
            <div className="p-6 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 space-y-5">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#2D5F84] dark:text-sky-400" />
                  <h2 className="text-sm font-extrabold text-[#111923] dark:text-white">
                    Activity Breakdown ({report.totalActivitiesLogged || 0})
                  </h2>
                </div>
                {activityBreakdown.length === 0 ? (
                  <p className="text-xs text-[#435269] dark:text-slate-400">No activities logged.</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {activityBreakdown.map((act) => (
                      <div
                        key={act.tag}
                        className="p-2.5 rounded-xl bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE]/70 dark:border-slate-800"
                      >
                        <p className="text-[10px] font-bold text-[#435269] dark:text-slate-400">{act.tag}</p>
                        <p className="text-sm font-black text-[#111923] dark:text-white">
                          {act.count} <span className="text-[10px] font-semibold">({act.sharePct}%)</span>
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-3 border-t border-[#CCD3DE] dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    <h2 className="text-sm font-extrabold text-[#111923] dark:text-white">
                      Weekly Learning
                    </h2>
                  </div>
                  <span className="text-xs font-extrabold text-[#008F7B] dark:text-[#00CAA7]">
                    {Number(report.learningCompletionPct || 0).toFixed(1)}%
                  </span>
                </div>
                {learningItems.length === 0 ? (
                  <p className="text-xs text-[#435269] dark:text-slate-400">No learning goals for this week.</p>
                ) : (
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {learningItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between text-xs p-2 rounded-lg bg-[#E3E7ED] dark:bg-slate-950"
                      >
                        <span className="font-semibold text-[#111923] dark:text-slate-200 truncate mr-2">
                          {item.title}
                        </span>
                        <span className="text-[11px] font-bold text-[#435269] dark:text-slate-400 shrink-0">
                          {item.completedUnits}/{item.targetUnits} {item.unitLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Section 5: Personal Weekly Review & History */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form
              onSubmit={handleSaveReview}
              className="lg:col-span-2 p-6 sm:p-7 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-[#008F7B] dark:text-[#00CAA7]" />
                  <div>
                    <h2 className="text-lg font-extrabold text-[#111923] dark:text-white">
                      Personal Weekly Review
                    </h2>
                    <p className="text-xs text-[#435269] dark:text-[#91A8BF]">
                      Reflect on {formatShortDate(selectedWeekStart)} – {formatShortDate(weekEnd)}
                    </p>
                  </div>
                </div>

                {/* Optional 1-5 Satisfaction Rating */}
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-[#435269] dark:text-slate-300 mr-1">
                    Rating:
                  </span>
                  {[1, 2, 3, 4, 5].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setSatisfactionRating(satisfactionRating === num ? null : num)}
                      className={`w-7 h-7 rounded-lg text-xs font-black flex items-center justify-center border transition cursor-pointer ${
                        satisfactionRating === num
                          ? 'bg-[#00B98B] text-[#071C17] border-[#00B98B]'
                          : 'bg-[#E3E7ED] dark:bg-slate-950 text-[#435269] dark:text-slate-400 border-[#CCD3DE] dark:border-slate-800'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>

              {saveMessage && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-[#CDEFE4] dark:bg-emerald-500/15 border border-[#00B98B]/40 text-xs font-bold text-[#006C60] dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{saveMessage}</span>
                </div>
              )}

              {saveError && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-bold text-rose-600 dark:text-rose-400">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{saveError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#435269] dark:text-slate-300 mb-1">
                    What went well this week?
                  </label>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={wentWell}
                    onChange={(e) => setWentWell(e.target.value)}
                    placeholder="Wins, milestones, moments of focus..."
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#435269] dark:text-slate-300 mb-1">
                    What did I learn?
                  </label>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={lessonsLearned}
                    onChange={(e) => setLessonsLearned(e.target.value)}
                    placeholder="Key insights, technical takeaways, self-awareness..."
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#435269] dark:text-slate-300 mb-1">
                    What challenges did I face?
                  </label>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={challenges}
                    onChange={(e) => setChallenges(e.target.value)}
                    placeholder="Obstacles, distractions, unexpected expenses..."
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#435269] dark:text-slate-300 mb-1">
                    What could I improve?
                  </label>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={improvements}
                    onChange={(e) => setImprovements(e.target.value)}
                    placeholder="Habits, routines, spending boundaries..."
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#435269] dark:text-slate-300 mb-1">
                  What are my priorities for next week?
                </label>
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={nextWeekPriorities}
                  onChange={(e) => setNextWeekPriorities(e.target.value)}
                  placeholder="Top 3 focus areas for next Monday–Sunday..."
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#435269] dark:text-slate-300 mb-1">
                  Personal Notes
                </label>
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={personalNotes}
                  onChange={(e) => setPersonalNotes(e.target.value)}
                  placeholder="Anything else worth remembering from this week..."
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                />
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={saveReviewMutation.isPending}
                  className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-[#00B98B] hover:bg-[#059669] disabled:opacity-50 text-[#071C17] flex items-center gap-2 shadow-sm cursor-pointer"
                >
                  <Save className="h-4 w-4" />
                  <span>{saveReviewMutation.isPending ? 'Saving...' : 'Save Weekly Review'}</span>
                </button>
              </div>
            </form>

            {/* Saved Reviews History */}
            <div className="p-6 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 space-y-4">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-[#008F7B] dark:text-[#00CAA7]" />
                <h2 className="text-base font-extrabold text-[#111923] dark:text-white">
                  Previous Reviews ({reviewHistory.length})
                </h2>
              </div>

              {reviewHistory.length === 0 ? (
                <p className="text-xs text-[#435269] dark:text-slate-400 py-8 text-center">
                  Save your first weekly reflection to build an archive of past weeks.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                  {reviewHistory.map((item) => {
                    const isSelected = item.weekStartDate === selectedWeekStart;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedWeekStart(item.weekStartDate)}
                        className={`w-full text-left p-3.5 rounded-xl border transition cursor-pointer space-y-1.5 ${
                          isSelected
                            ? 'bg-[#CDEFE4]/60 dark:bg-emerald-500/15 border-[#00B98B]'
                            : 'bg-[#E5E9F0] dark:bg-slate-950 border-[#CCD3DE] dark:border-slate-800 hover:border-[#00B98B]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#111923] dark:text-white">
                            {formatShortDate(item.weekStartDate)} –{' '}
                            {formatShortDate(shiftDateDays(item.weekStartDate, 6))}
                          </span>
                          {item.satisfactionRating && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#111317] text-white dark:bg-[#00CAA7] dark:text-[#042F2E]">
                              <Star className="h-2.5 w-2.5" />
                              {item.satisfactionRating}/5
                            </span>
                          )}
                        </div>
                        {(item.nextWeekPriorities || item.wentWell) && (
                          <p className="text-[11px] text-[#435269] dark:text-slate-400 line-clamp-2">
                            {item.nextWeekPriorities || item.wentWell}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
