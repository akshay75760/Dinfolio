import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { NavLink } from 'react-router-dom';
import {
  TrendingUp,
  Download,
  Calendar,
  Flame,
  Award,
  PieChart as PieIcon,
  BarChart2,
  Grid,
  CheckCircle2,
  UtensilsCrossed,
  Sparkles,
  AlertTriangle,
  AlertCircle,
  TrendingDown,
  Repeat,
  Tag,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import apiClient from '../api/apiClient';
import { useTheme } from '../context/ThemeContext';
import FinancialForecastSection from '../components/FinancialForecastSection';

const CATEGORY_COLORS = [
  '#00B98B', // emerald
  '#1674B9', // info blue
  '#008F7B', // deep teal
  '#F59E0B', // amber
  '#B33949', // muted danger red
  '#6366F1', // indigo
];

export default function ChartsPage() {
  const { isDark } = useTheme();
  const currentMonth = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  }).format(new Date()).substring(0, 7);

  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [downloading, setDownloading] = useState(false);

  // Fetch Analytics Overview
  const { data, isLoading } = useQuery({
    queryKey: ['analytics', selectedMonth],
    queryFn: async () => {
      const res = await apiClient.get('/api/v1/analytics/overview', {
        params: { month: selectedMonth },
      });
      return res.data;
    },
  });

  // Handle CSV Download
  const handleExportCsv = async () => {
    try {
      setDownloading(true);
      const res = await apiClient.get('/api/v1/analytics/export', {
        params: { month: selectedMonth },
        responseType: 'blob',
      });

      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `dinfolio_expenses_${selectedMonth}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      alert('Failed to download CSV backup');
    } finally {
      setDownloading(false);
    }
  };

  const categorySpend = data?.categorySpend || [];
  const categoryComparison = data?.categoryComparison || [];
  const previousMonthTotal = Number(data?.previousMonthTotal || 0);
  const dailyTrend = (data?.dailyTrend || []).map((item) => ({
    ...item,
    displayDate: item.date.substring(8, 10), // Day number "01", "02"...
  }));
  const targetConsistency = data?.targetConsistency || [];
  const weeklyLearning = data?.weeklyLearning || [];
  const smartInsights = Array.isArray(data?.smartInsights) ? data.smartInsights : [];

  const getInsightStyle = (severity) => {
    switch (severity) {
      case 'CRITICAL':
        return {
          card: 'bg-rose-500/10 border-rose-500/35 dark:bg-rose-950/30 dark:border-rose-500/40',
          iconWrap: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
          badge: 'bg-rose-600 text-white',
        };
      case 'WARNING':
        return {
          card: 'bg-amber-500/10 border-amber-500/35 dark:bg-amber-950/25 dark:border-amber-500/35',
          iconWrap: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
          badge: 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/30',
        };
      case 'POSITIVE':
        return {
          card: 'bg-[#DCEBE6]/80 border-[#00B98B]/40 dark:bg-emerald-500/10 dark:border-emerald-500/30',
          iconWrap: 'bg-[#00B98B]/20 text-[#006C60] dark:text-emerald-400',
          badge: 'bg-[#00B98B] text-[#071C17]',
        };
      default:
        return {
          card: 'bg-[#E3E7ED]/70 border-[#CCD3DE] dark:bg-slate-950/70 dark:border-slate-800',
          iconWrap: 'bg-[#DAE7F0] text-[#2D5F84] dark:bg-sky-500/15 dark:text-sky-400',
          badge: 'bg-[#CCD3DE] text-[#111923] dark:bg-slate-800 dark:text-slate-200',
        };
    }
  };

  const renderInsightIcon = (type, severity) => {
    if (type === 'BUDGET') {
      return severity === 'CRITICAL' || severity === 'WARNING' ? (
        <AlertTriangle className="h-4 w-4" />
      ) : (
        <CheckCircle2 className="h-4 w-4" />
      );
    }
    if (type === 'COMPARISON') {
      return severity === 'POSITIVE' ? (
        <TrendingDown className="h-4 w-4" />
      ) : (
        <TrendingUp className="h-4 w-4" />
      );
    }
    if (type === 'ANOMALY') return <AlertCircle className="h-4 w-4" />;
    if (type === 'RECURRING') return <Repeat className="h-4 w-4" />;
    if (type === 'CATEGORY') return <Tag className="h-4 w-4" />;
    if (type === 'PEAK') return <Calendar className="h-4 w-4" />;
    return <Sparkles className="h-4 w-4" />;
  };

  return (
    <div className="space-y-6">
      {/* =========================================================================
          1. UNIFIED HEADER WITH MONTH PICKER & EXPORT CSV ACTION
          ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 sm:p-7 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none transition-all">
        <div>
          <div className="flex items-center gap-2.5 mb-1.5">
            <div className="w-8 h-8 rounded-lg bg-[#DCEBE6] dark:bg-emerald-500/15 flex items-center justify-center">
              <TrendingUp className="h-4 w-4 text-[#245D51] dark:text-emerald-400" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111923] dark:text-[#F3F7FC]">
              Improvement Analytics
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#435269] dark:text-[#91A8BF] font-medium">
            Visual feedback loop • Category leaks, daily trend, habit heatmap, and CSV export
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Month Selector */}
          <div className="relative">
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-[#E3E7ED] dark:bg-slate-800 border border-[#CCD3DE] dark:border-slate-700 text-[#111923] dark:text-white rounded-[11px] px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#245C73] cursor-pointer"
            />
          </div>

          {/* Prominent Action: Near-black Export CSV */}
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={downloading}
            className="bg-[#111317] hover:bg-[#282D34] text-white font-bold text-xs sm:text-sm px-4 py-2.5 rounded-[11px] shadow-sm transition active:scale-[0.99] flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Download className="h-4 w-4 shrink-0 text-white" />
            <span>{downloading ? 'Exporting...' : 'Export CSV'}</span>
          </button>

          {/* Manage Tiffin Section Button */}
          <NavLink
            to="/tiffin"
            className="bg-[#0F766E] hover:bg-[#115E59] active:bg-[#134E4A] text-white dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF] dark:active:bg-[#0D9488] dark:text-[#042F2E] font-bold text-xs sm:text-sm px-4 py-2.5 rounded-[11px] shadow-sm transition active:scale-[0.99] flex items-center gap-2 cursor-pointer"
          >
            <UtensilsCrossed className="h-4 w-4 shrink-0" />
            <span>Manage Tiffin</span>
          </NavLink>
        </div>
      </div>

      {/* =========================================================================
          2. FOUR ALIGNED KPI CARDS
          ========================================================================= */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Month Total */}
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none flex flex-col justify-between">
          <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
            Month Total Spend
          </p>
          <div className="mt-2">
            <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111923] dark:text-[#F3F7FC] tabular-nums">
              ₹{Number(data?.monthTotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <p className="text-[11px] text-[#637083] dark:text-slate-400 mt-2 font-medium">
            Recorded in {selectedMonth}
          </p>
        </div>

        {/* Card 2: Daily Average */}
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none flex flex-col justify-between">
          <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
            Daily Average
          </p>
          <div className="mt-2">
            <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111923] dark:text-[#F3F7FC] tabular-nums">
              ₹{Number(data?.dailyAverage || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <p className="text-[11px] text-[#637083] dark:text-slate-400 mt-2 font-medium">
            Spend rate per day
          </p>
        </div>

        {/* Card 3: Current Streak */}
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
              Current Streak
            </p>
            <p className="text-xl sm:text-2xl font-extrabold text-[#111923] dark:text-[#F3F7FC] mt-0.5 tabular-nums">
              {data?.currentStreak || 0} Days
            </p>
          </div>
        </div>

        {/* Card 4: Best Streak */}
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
            <Award className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
              Best Streak
            </p>
            <p className="text-xl sm:text-2xl font-extrabold text-[#111923] dark:text-[#F3F7FC] mt-0.5 tabular-nums">
              {data?.bestStreak || 0} Days
            </p>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="p-16 text-center text-xs text-[#637083] dark:text-slate-500 animate-pulse">
          Computing analytics data...
        </div>
      ) : (
        <div className="space-y-6">
          {/* =========================================================================
              SMART EXPENSE INSIGHTS
              ========================================================================= */}
          <div className="p-6 sm:p-7 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#DCEBE6] dark:bg-emerald-500/15 flex items-center justify-center">
                  <Sparkles className="h-3.5 w-3.5 text-[#245D51] dark:text-emerald-400" />
                </div>
                <h2 className="text-sm sm:text-base font-bold text-[#111923] dark:text-[#F3F7FC]">
                  Smart Expense Insights ({selectedMonth})
                </h2>
              </div>
              <span className="text-xs font-semibold text-[#637083] dark:text-slate-400">
                Automated spend, anomaly, budget & recurring analysis
              </span>
            </div>

            {!smartInsights.length ? (
              <div className="p-6 text-center text-xs text-[#637083] dark:text-slate-500 rounded-[14px] border border-dashed border-[#CCD3DE] dark:border-slate-800">
                No spending insights available for {selectedMonth} yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {smartInsights.map((insight) => {
                  const style = getInsightStyle(insight.severity);
                  return (
                    <div
                      key={insight.id}
                      className={`p-4 rounded-[14px] border transition flex flex-col justify-between gap-2.5 ${style.card}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${style.iconWrap}`}
                          >
                            {renderInsightIcon(insight.type, insight.severity)}
                          </div>
                          <h3 className="text-xs sm:text-sm font-extrabold text-[#111923] dark:text-[#F3F7FC] leading-snug">
                            {insight.title}
                          </h3>
                        </div>
                        {insight.metric && (
                          <span
                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0 tabular-nums ${style.badge}`}
                          >
                            {insight.metric}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-[#435269] dark:text-slate-300 font-medium leading-relaxed">
                        {insight.message}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* =========================================================================
              FINANCIAL FORECAST & SCENARIO SIMULATOR
              ========================================================================= */}
          <FinancialForecastSection selectedMonth={selectedMonth} />

          {/* =========================================================================
              3. TWO EQUAL-WIDTH LARGE CHARTS (DONUT & 30-DAY DAILY BAR)
              ========================================================================= */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Chart 1: Monthly Spend by Category (Donut) */}
            <div className="p-6 sm:p-7 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none flex flex-col justify-between min-h-[340px]">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 rounded-lg bg-[#DCEBE6] dark:bg-emerald-500/15 flex items-center justify-center">
                  <PieIcon className="h-3.5 w-3.5 text-[#245D51] dark:text-emerald-400" />
                </div>
                <h2 className="text-sm sm:text-base font-bold text-[#111923] dark:text-[#F3F7FC]">
                  Monthly Spend by Category
                </h2>
              </div>

              {!categorySpend.length ? (
                <div className="h-60 flex flex-col items-center justify-center text-xs text-[#637083] dark:text-slate-500">
                  <PieIcon className="h-8 w-8 mb-2 opacity-50" />
                  <span>No expense transactions recorded for this month.</span>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-6 my-auto">
                  <div className="h-56 w-56 relative flex items-center justify-center shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categorySpend}
                          dataKey="totalAmount"
                          nameKey="category"
                          innerRadius={55}
                          outerRadius={80}
                          paddingAngle={3}
                        >
                          {categorySpend.map((entry, index) => (
                            <Cell
                              key={`cell-${index}`}
                              fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value) => [
                            `₹${Number(value).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
                            'Spend',
                          ]}
                          contentStyle={{
                            backgroundColor: isDark ? '#0f172a' : '#eff1f5',
                            borderColor: isDark ? '#334155' : '#ccd3de',
                            color: isDark ? '#f8fafc' : '#111923',
                            borderRadius: '12px',
                            fontSize: '12px',
                            fontWeight: '600',
                            boxShadow: '0 4px 18px rgba(37,46,62,0.08)',
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute text-center pointer-events-none">
                      <p className="text-[10px] font-bold text-[#637083] dark:text-slate-400 uppercase tracking-wider">
                        Total
                      </p>
                      <p className="text-xs sm:text-sm font-extrabold text-[#111923] dark:text-[#F3F7FC]">
                        ₹{Number(data?.monthTotal || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                      </p>
                    </div>
                  </div>

                  {/* Ranked Legend */}
                  <div className="flex-1 w-full space-y-2 max-h-56 overflow-y-auto pr-1">
                    {categorySpend.map((cat, idx) => (
                      <div
                        key={cat.category}
                        className="flex items-center justify-between text-xs p-2 rounded-[10px] bg-[#E3E7ED] dark:bg-slate-950/60 border border-[#CCD3DE] dark:border-slate-800/80"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{
                              backgroundColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
                            }}
                          />
                          <span className="font-bold text-[#111923] dark:text-slate-300">
                            {cat.category}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="font-extrabold text-[#111923] dark:text-slate-100 mr-2 tabular-nums">
                            ₹{Number(cat.totalAmount).toLocaleString('en-IN')}
                          </span>
                          <span className="text-[11px] font-semibold text-[#637083] dark:text-slate-500">
                            ({cat.percentage}%)
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Chart 2: 30-Day Daily Expense Trend (Bar Chart) */}
            <div className="p-6 sm:p-7 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none flex flex-col justify-between min-h-[340px]">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[#DCEBE6] dark:bg-emerald-500/15 flex items-center justify-center">
                    <BarChart2 className="h-3.5 w-3.5 text-[#245D51] dark:text-emerald-400" />
                  </div>
                  <h2 className="text-sm sm:text-base font-bold text-[#111923] dark:text-[#F3F7FC]">
                    Daily Expense Trend (₹)
                  </h2>
                </div>
                <span className="text-xs font-semibold text-[#637083] dark:text-slate-400">
                  Avg: ₹{Number(data?.dailyAverage || 0).toFixed(0)} / day
                </span>
              </div>

              {!dailyTrend.length ? (
                <div className="h-60 flex flex-col items-center justify-center text-xs text-[#637083] dark:text-slate-500">
                  <BarChart2 className="h-8 w-8 mb-2 opacity-50" />
                  <span>No daily trend data recorded for this month.</span>
                </div>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dailyTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <XAxis
                        dataKey="displayDate"
                        stroke={isDark ? '#64748b' : '#637083'}
                        fontSize={10}
                        tickLine={false}
                      />
                      <YAxis
                        stroke={isDark ? '#64748b' : '#637083'}
                        fontSize={10}
                        tickLine={false}
                        tickFormatter={(v) => `₹${v}`}
                      />
                      <Tooltip
                        formatter={(val) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Spend']}
                        labelFormatter={(label) => `Day ${label}`}
                        contentStyle={{
                          backgroundColor: isDark ? '#0f172a' : '#eff1f5',
                          borderColor: isDark ? '#334155' : '#ccd3de',
                          color: isDark ? '#f8fafc' : '#111923',
                          borderRadius: '12px',
                          fontSize: '12px',
                          fontWeight: '600',
                          boxShadow: '0 4px 18px rgba(37,46,62,0.08)',
                        }}
                      />
                      {data?.dailyAverage && (
                        <ReferenceLine
                          y={Number(data.dailyAverage)}
                          stroke="#008F7B"
                          strokeDasharray="3 3"
                        />
                      )}
                      <Bar dataKey="dailyTotal" fill="#1674B9" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* =========================================================================
              4. FULL-WIDTH TARGET CONSISTENCY GRID (HEATMAP)
              ========================================================================= */}
          <div className="p-6 sm:p-7 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#DCEBE6] dark:bg-emerald-500/15 flex items-center justify-center">
                  <Grid className="h-3.5 w-3.5 text-[#245D51] dark:text-emerald-400" />
                </div>
                <h2 className="text-sm sm:text-base font-bold text-[#111923] dark:text-[#F3F7FC]">
                  Daily Minimal Target Consistency (Last 60 Days)
                </h2>
              </div>

              {/* Intensity Legend */}
              <div className="flex items-center gap-1.5 text-xs text-[#637083] dark:text-slate-400 font-semibold">
                <span>Less</span>
                <span className="h-3 w-3 rounded-sm bg-[#D5DDE6] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800" />
                <span className="h-3 w-3 rounded-sm bg-[#CDEFE4] dark:bg-emerald-950 border border-[#00B98B]/30 dark:border-emerald-900" />
                <span className="h-3 w-3 rounded-sm bg-[#5ED5B2] dark:bg-emerald-700/60 border border-[#00B98B]/50 dark:border-emerald-600" />
                <span className="h-3 w-3 rounded-sm bg-[#00B98B] border border-[#00B98B] shadow-sm" />
                <span>More</span>
              </div>
            </div>

            {!targetConsistency.length ? (
              <div className="p-8 text-center text-xs text-[#637083] dark:text-slate-500">
                No target completion history recorded across the last 60 days.
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5 p-4 bg-[#E3E7ED] dark:bg-slate-950/70 rounded-[14px] border border-[#CCD3DE] dark:border-slate-800">
                {targetConsistency.map((day) => {
                  let colorClass = isDark
                    ? 'bg-slate-900 border-slate-800 text-transparent'
                    : 'bg-[#D5DDE6] border-[#CCD3DE] text-transparent';

                  if (day.scorePct >= 100) {
                    colorClass = isDark
                      ? 'bg-emerald-500 border-emerald-400 text-slate-950 font-bold shadow-sm'
                      : 'bg-[#00B98B] border-[#00B98B] text-[#071C17] font-bold shadow-sm';
                  } else if (day.scorePct >= 66) {
                    colorClass = isDark
                      ? 'bg-emerald-600/70 border-emerald-500 text-white font-bold shadow-sm'
                      : 'bg-[#5ED5B2] border-[#43C29E] text-[#071C17] font-bold shadow-sm';
                  } else if (day.scorePct >= 33) {
                    colorClass = isDark
                      ? 'bg-emerald-800/60 border-emerald-700'
                      : 'bg-[#CDEFE4] border-[#00B98B]/30';
                  } else if (day.scorePct > 0) {
                    colorClass = isDark
                      ? 'bg-emerald-950 border-emerald-900'
                      : 'bg-[#DCEBE6] border-[#CCD3DE]';
                  }

                  return (
                    <div
                      key={day.date}
                      title={`${day.date}: ${day.completedCount}/${day.totalActive} completed (${day.scorePct}%)`}
                      className={`h-5 w-5 sm:h-6 sm:w-6 rounded-md border transition cursor-pointer hover:scale-110 flex items-center justify-center text-[10px] ${colorClass}`}
                    >
                      {day.scorePct === 100 && <span>✓</span>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* =========================================================================
              5. FULL-WIDTH MONTH-TO-MONTH CATEGORY COMPARISON
              ========================================================================= */}
          <div className="p-6 sm:p-7 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#DAE7F0] dark:bg-sky-500/15 flex items-center justify-center">
                  <BarChart2 className="h-3.5 w-3.5 text-[#2D5F84] dark:text-sky-400" />
                </div>
                <h2 className="text-sm sm:text-base font-bold text-[#111923] dark:text-[#F3F7FC]">
                  Month-to-Month Comparison (Current vs Previous)
                </h2>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold text-[#435269] dark:text-slate-400">
                <span>Prev Month: ₹{previousMonthTotal.toLocaleString('en-IN')}</span>
                <span>•</span>
                <span>Current: ₹{Number(data?.monthTotal || 0).toLocaleString('en-IN')}</span>
              </div>
            </div>

            {!categoryComparison.length ? (
              <div className="p-8 text-center text-xs text-[#637083] dark:text-slate-500 rounded-[14px] border border-dashed border-[#CCD3DE] dark:border-slate-800">
                No expense data available to compare months.
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryComparison} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <XAxis
                      dataKey="category"
                      stroke={isDark ? '#64748b' : '#637083'}
                      fontSize={11}
                      tickLine={false}
                    />
                    <YAxis
                      stroke={isDark ? '#64748b' : '#637083'}
                      fontSize={11}
                      tickLine={false}
                      tickFormatter={(v) => `₹${v}`}
                    />
                    <Tooltip
                      formatter={(val, name) => [
                        `₹${Number(val).toLocaleString('en-IN')}`,
                        name === 'currentMonth' ? 'Current Month' : 'Previous Month',
                      ]}
                      contentStyle={{
                        backgroundColor: isDark ? '#0f172a' : '#eff1f5',
                        borderColor: isDark ? '#334155' : '#ccd3de',
                        color: isDark ? '#f8fafc' : '#111923',
                        borderRadius: '12px',
                        fontSize: '12px',
                        fontWeight: '600',
                      }}
                    />
                    <Bar dataKey="previousMonth" name="previousMonth" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="currentMonth" name="currentMonth" fill="#00B98B" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* =========================================================================
              6. FULL-WIDTH WEEKLY LEARNING COVERAGE (LAST 6 WEEKS)
              ========================================================================= */}
          <div className="p-6 sm:p-7 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#DCEBE6] dark:bg-emerald-500/15 flex items-center justify-center">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#245D51] dark:text-emerald-400" />
                </div>
                <h2 className="text-sm sm:text-base font-bold text-[#111923] dark:text-[#F3F7FC]">
                  Weekly Learning Coverage % (Last 6 Weeks)
                </h2>
              </div>
              <span className="text-xs font-semibold text-[#637083] dark:text-slate-400">
                Target units vs completed coverage
              </span>
            </div>

            {!weeklyLearning.length ? (
              <div className="p-8 text-center text-xs text-[#637083] dark:text-slate-500 rounded-[14px] border border-dashed border-[#CCD3DE] dark:border-slate-800">
                No learning records logged across past weeks yet.
              </div>
            ) : (
              <div className="space-y-3.5">
                {weeklyLearning.map((week) => (
                  <div key={week.weekStartDate} className="space-y-1.5">
                    <div className="flex justify-between items-center text-xs font-semibold text-[#111923] dark:text-slate-300">
                      <span>Week of {week.weekStartDate}</span>
                      <span className="font-extrabold text-[#006C60] dark:text-teal-300">
                        {week.coveragePct}% ({week.completedUnits} / {week.targetUnits} units)
                      </span>
                    </div>
                    <div className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 h-2.5 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#008F7B] to-[#00B98B] transition-all duration-500 rounded-full"
                        style={{ width: `${Math.min(week.coveragePct, 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
