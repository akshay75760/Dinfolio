import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  TrendingUp,
  Download,
  Calendar,
  Wallet,
  Flame,
  Award,
  PieChart as PieIcon,
  BarChart2,
  Grid,
  CheckCircle2,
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

const CATEGORY_COLORS = [
  '#10b981', // emerald-500
  '#14b8a6', // teal-500
  '#6366f1', // indigo-500
  '#f59e0b', // amber-500
  '#f43f5e', // rose-500
  '#06b6d4', // cyan-500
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
  const dailyTrend = (data?.dailyTrend || []).map((item) => ({
    ...item,
    displayDate: item.date.substring(8, 10), // Day number "01", "02"...
  }));
  const targetConsistency = data?.targetConsistency || [];
  const weeklyLearning = data?.weeklyLearning || [];

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/80 p-5 rounded-2xl border border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-cyan-400 mb-1">
            <TrendingUp className="h-5 w-5" />
            <h1 className="text-xl font-bold text-slate-100">Improvement Analytics</h1>
          </div>
          <p className="text-xs text-slate-400">
            Visual feedback loop • Category leaks, daily trend, habit heatmap, and CSV export
          </p>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
          />

          <button
            onClick={handleExportCsv}
            disabled={downloading}
            className="flex items-center gap-1.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs transition shadow-lg shadow-cyan-500/20 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>{downloading ? 'Exporting...' : 'Export CSV'}</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl">
          <p className="text-xs text-slate-400 font-medium">Month Total</p>
          <p className="text-xl font-bold text-slate-100 mt-1">
            ₹{Number(data?.monthTotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl">
          <p className="text-xs text-slate-400 font-medium">Daily Average</p>
          <p className="text-xl font-bold text-slate-100 mt-1">
            ₹{Number(data?.dailyAverage || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Flame className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs text-slate-400">Current Streak</p>
            <p className="text-lg font-bold text-slate-100">{data?.currentStreak || 0} Days</p>
          </div>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <Award className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs text-slate-400">Best Streak</p>
            <p className="text-lg font-bold text-slate-100">{data?.bestStreak || 0} Days</p>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="p-12 text-center text-xs text-slate-500 animate-pulse">
          Computing analytics...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top Row: Donut Chart + Daily Bar Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Chart 1: Monthly Spend by Category (Donut) */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
              <div className="flex items-center gap-2 text-emerald-400 mb-4">
                <PieIcon className="h-4 w-4" />
                <h2 className="text-sm font-semibold text-slate-200">
                  Monthly Spend by Category
                </h2>
              </div>

              {!categorySpend.length ? (
                <div className="h-60 flex items-center justify-center text-xs text-slate-500">
                  No expense transactions recorded for this month.
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="h-56 w-56 relative flex items-center justify-center">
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
                            backgroundColor: '#0f172a',
                            border: '1px solid #334155',
                            borderRadius: '12px',
                            fontSize: '12px',
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute text-center pointer-events-none">
                      <p className="text-[10px] text-slate-400 uppercase tracking-wider">Total</p>
                      <p className="text-xs font-bold text-slate-100">
                        ₹{Number(data?.monthTotal || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                      </p>
                    </div>
                  </div>

                  {/* Ranked Legend */}
                  <div className="flex-1 w-full space-y-2">
                    {categorySpend.map((cat, idx) => (
                      <div
                        key={cat.category}
                        className="flex items-center justify-between text-xs p-1.5 rounded-lg bg-slate-950/60 border border-slate-800/80"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{
                              backgroundColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
                            }}
                          />
                          <span className="font-medium text-slate-300">{cat.category}</span>
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-slate-100 mr-2">
                            ₹{Number(cat.totalAmount).toLocaleString('en-IN')}
                          </span>
                          <span className="text-[11px] text-slate-500">({cat.percentage}%)</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Chart 2: 30-Day Daily Expense Trend (Bar Chart) */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2 text-cyan-400">
                  <BarChart2 className="h-4 w-4" />
                  <h2 className="text-sm font-semibold text-slate-200">
                    Daily Expense Trend (₹)
                  </h2>
                </div>
                <span className="text-[11px] text-slate-500">
                  Avg: ₹{Number(data?.dailyAverage || 0).toFixed(0)} / day
                </span>
              </div>

              {!dailyTrend.length ? (
                <div className="h-60 flex items-center justify-center text-xs text-slate-500">
                  No daily trend data available for this period.
                </div>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dailyTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <XAxis
                        dataKey="displayDate"
                        stroke={isDark ? '#64748b' : '#94a3b8'}
                        fontSize={10}
                        tickLine={false}
                      />
                      <YAxis
                        stroke={isDark ? '#64748b' : '#94a3b8'}
                        fontSize={10}
                        tickLine={false}
                        tickFormatter={(v) => `₹${v}`}
                      />
                      <Tooltip
                        formatter={(val) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Spend']}
                        labelFormatter={(label) => `Day ${label}`}
                        contentStyle={{
                          backgroundColor: isDark ? '#0f172a' : '#ffffff',
                          border: isDark ? '1px solid #334155' : '1px solid #cbd5e1',
                          color: isDark ? '#f8fafc' : '#0f172a',
                          borderRadius: '12px',
                          fontSize: '12px',
                          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                        }}
                      />
                      {data?.dailyAverage && (
                        <ReferenceLine
                          y={Number(data.dailyAverage)}
                          stroke="#0ea5e9"
                          strokeDasharray="3 3"
                        />
                      )}
                      <Bar dataKey="dailyTotal" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Chart 3: Target Consistency Grid (GitHub-Style Heatmap) */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 text-sky-500 font-bold">
                <Grid className="h-4 w-4" />
                <h2 className="text-sm font-bold text-slate-100">
                  Daily Minimal Target Consistency (Last 60 Days)
                </h2>
              </div>

              {/* Intensity Legend */}
              <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-medium">
                <span>Less</span>
                <span className={`h-2.5 w-2.5 rounded-sm ${isDark ? 'bg-slate-900 border border-slate-800' : 'bg-slate-200 border border-slate-300'}`} />
                <span className={`h-2.5 w-2.5 rounded-sm ${isDark ? 'bg-sky-950 border border-sky-900' : 'bg-sky-100 border border-sky-200'}`} />
                <span className={`h-2.5 w-2.5 rounded-sm ${isDark ? 'bg-sky-700/60 border border-sky-600' : 'bg-sky-200 border border-sky-300'}`} />
                <span className="h-2.5 w-2.5 rounded-sm bg-sky-400 border border-sky-400" />
                <span className="h-2.5 w-2.5 rounded-sm bg-sky-500 border border-sky-400" />
                <span>More</span>
              </div>
            </div>

            {!targetConsistency.length ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No target completion history available yet.
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5 p-3 bg-slate-950/70 rounded-xl border border-slate-800">
                {targetConsistency.map((day) => {
                  let colorClass = isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-200 border-slate-300';
                  if (day.scorePct >= 100) {
                    colorClass = 'bg-sky-500 border-sky-400 text-white font-bold shadow-sm';
                  } else if (day.scorePct >= 66) {
                    colorClass = 'bg-sky-400 border-sky-300 text-slate-950 font-bold shadow-sm';
                  } else if (day.scorePct >= 33) {
                    colorClass = isDark ? 'bg-sky-700/60 border-sky-600' : 'bg-sky-200 border-sky-300';
                  } else if (day.scorePct > 0) {
                    colorClass = isDark ? 'bg-sky-950 border-sky-900' : 'bg-sky-100 border-sky-200';
                  }

                  return (
                    <div
                      key={day.date}
                      title={`${day.date}: ${day.completedCount}/${day.totalActive} completed (${day.scorePct}%)`}
                      className={`h-5 w-5 sm:h-6 sm:w-6 rounded-md border transition cursor-pointer hover:scale-110 flex items-center justify-center text-[9px] ${colorClass}`}
                    >
                      {day.scorePct === 100 && (
                        <span className={isDark ? 'text-slate-950 font-bold' : 'text-white font-bold'}>✓</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Chart 4: Weekly Learning Coverage (Last 6 Weeks) */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 text-indigo-400">
                <CheckCircle2 className="h-4 w-4" />
                <h2 className="text-sm font-semibold text-slate-200">
                  Weekly Learning Coverage % (Last 6 Weeks)
                </h2>
              </div>
              <span className="text-[11px] text-slate-500">
                Target units vs completed coverage
              </span>
            </div>

            {!weeklyLearning.length ? (
              <div className="p-8 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
                No learning records logged across past weeks yet.
              </div>
            ) : (
              <div className="space-y-3">
                {weeklyLearning.map((week) => (
                  <div key={week.weekStartDate} className="space-y-1">
                    <div className="flex justify-between items-center text-xs text-slate-300">
                      <span>Week of {week.weekStartDate}</span>
                      <span className="font-semibold text-indigo-400">
                        {week.coveragePct}% ({week.completedUnits} / {week.targetUnits} units)
                      </span>
                    </div>
                    <div className="w-full bg-slate-950 border border-slate-800 h-2.5 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-indigo-500 to-teal-400 transition-all duration-500"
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
