import React, { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  TrendingUp,
  SlidersHorizontal,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  CalendarClock,
  Info,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
} from 'recharts';
import apiClient from '../api/apiClient';
import { useTheme } from '../context/ThemeContext';

const formatInr = (val) =>
  Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export default function FinancialForecastSection({ selectedMonth }) {
  const { isDark } = useTheme();

  // Interactive Scenario Simulation State (never saved to DB)
  const [showSimulator, setShowSimulator] = useState(false);
  const [dailyPctOffset, setDailyPctOffset] = useState(0);
  const [dailyAmtOffset, setDailyAmtOffset] = useState('');
  const [extraExpense, setExtraExpense] = useState('');
  const [budgetOverride, setBudgetOverride] = useState('');
  const [excludedBillIds, setExcludedBillIds] = useState([]);
  const [excludedEmiIds, setExcludedEmiIds] = useState([]);
  const [simulatedData, setSimulatedData] = useState(null);

  const { data: baseForecast, isLoading } = useQuery({
    queryKey: ['analytics', 'forecast', selectedMonth],
    queryFn: async () => {
      const res = await apiClient.get('/api/v1/analytics/forecast', {
        params: { month: selectedMonth },
      });
      return res.data;
    },
  });

  // Reset local simulation whenever user picks a different month
  useEffect(() => {
    setDailyPctOffset(0);
    setDailyAmtOffset('');
    setExtraExpense('');
    setBudgetOverride('');
    setExcludedBillIds([]);
    setExcludedEmiIds([]);
    setSimulatedData(null);
  }, [selectedMonth]);

  const simulateMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await apiClient.post('/api/v1/analytics/forecast/simulate', payload);
      return res.data;
    },
    onSuccess: (resData) => {
      setSimulatedData(resData);
    },
  });

  const forecast = simulatedData || baseForecast;

  const runSimulation = (overrides = {}) => {
    const nextPct = overrides.dailyPctOffset !== undefined ? overrides.dailyPctOffset : dailyPctOffset;
    const nextAmt = overrides.dailyAmtOffset !== undefined ? overrides.dailyAmtOffset : dailyAmtOffset;
    const nextExtra = overrides.extraExpense !== undefined ? overrides.extraExpense : extraExpense;
    const nextBudget = overrides.budgetOverride !== undefined ? overrides.budgetOverride : budgetOverride;
    const nextExclBills = overrides.excludedBillIds !== undefined ? overrides.excludedBillIds : excludedBillIds;
    const nextExclEmis = overrides.excludedEmiIds !== undefined ? overrides.excludedEmiIds : excludedEmiIds;

    simulateMutation.mutate({
      month: selectedMonth,
      dailySpendAdjustmentPct: Number(nextPct) !== 0 ? Number(nextPct) : null,
      dailySpendAdjustmentAmount: nextAmt !== '' ? Number(nextAmt) : null,
      extraUpcomingExpense: nextExtra !== '' ? Number(nextExtra) : null,
      plannedBudgetOverride: nextBudget !== '' ? Number(nextBudget) : null,
      excludedBillIds: nextExclBills,
      excludedEmiIds: nextExclEmis,
    });
  };

  const resetSimulation = () => {
    setDailyPctOffset(0);
    setDailyAmtOffset('');
    setExtraExpense('');
    setBudgetOverride('');
    setExcludedBillIds([]);
    setExcludedEmiIds([]);
    setSimulatedData(null);
  };

  const toggleBillExcluded = (billId) => {
    const next = excludedBillIds.includes(billId)
      ? excludedBillIds.filter((id) => id !== billId)
      : [...excludedBillIds, billId];
    setExcludedBillIds(next);
    runSimulation({ excludedBillIds: next });
  };

  const toggleEmiExcluded = (emiId) => {
    const next = excludedEmiIds.includes(emiId)
      ? excludedEmiIds.filter((id) => id !== emiId)
      : [...excludedEmiIds, emiId];
    setExcludedEmiIds(next);
    runSimulation({ excludedEmiIds: next });
  };

  const getRiskMeta = (level, utilizationPct) => {
    switch (level) {
      case 'HIGH':
        return {
          label: `Overspend Risk (${utilizationPct}%)`,
          classes: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35',
          Icon: ShieldAlert,
        };
      case 'MODERATE':
        return {
          label: `Watch Zone (${utilizationPct}%)`,
          classes: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35',
          Icon: AlertTriangle,
        };
      case 'LOW':
        return {
          label: `On Track (${utilizationPct}%)`,
          classes: 'bg-[#CDEFE4] text-[#006C60] dark:bg-emerald-500/20 dark:text-emerald-300 border-[#00B98B]/40',
          Icon: ShieldCheck,
        };
      default:
        return {
          label: 'No Budget Set',
          classes: 'bg-[#E3E7ED] text-[#435269] dark:bg-slate-800 dark:text-slate-300 border-[#CCD3DE] dark:border-slate-700',
          Icon: Info,
        };
    }
  };

  const riskMeta = getRiskMeta(
    forecast?.budgetRiskLevel,
    Number(forecast?.expectedBudgetUtilizationPct || 0).toFixed(1)
  );
  const RiskIcon = riskMeta.Icon;

  const seriesData = (forecast?.dailySeries || []).map((pt) => ({
    ...pt,
    actualNum: pt.actualCumulative !== null && pt.actualCumulative !== undefined ? Number(pt.actualCumulative) : null,
    projectedNum:
      pt.projectedCumulative !== null && pt.projectedCumulative !== undefined
        ? Number(pt.projectedCumulative)
        : null,
  }));

  const recurringCommitments = Array.isArray(forecast?.recurringBillCommitments)
    ? forecast.recurringBillCommitments
    : [];
  const emiCommitments = Array.isArray(forecast?.emiCommitments) ? forecast.emiCommitments : [];

  return (
    <div className="p-6 sm:p-7 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none space-y-5">
      {/* Header & Risk Indicator */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#DAE7F0] dark:bg-sky-500/15 flex items-center justify-center">
              <CalendarClock className="h-3.5 w-3.5 text-[#2D5F84] dark:text-sky-400" />
            </div>
            <h2 className="text-sm sm:text-base font-bold text-[#111923] dark:text-[#F3F7FC]">
              Financial Forecast ({selectedMonth})
            </h2>
            {!forecast?.historicalCompleted ? (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#DAE7F0] dark:bg-sky-500/20 text-[#2D5F84] dark:text-sky-300">
                Rule-Based Estimates
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E3E7ED] dark:bg-slate-800 text-[#435269] dark:text-slate-300">
                Completed Month Actuals
              </span>
            )}
            {forecast?.simulated && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                Scenario Active (Unsaved)
              </span>
            )}
          </div>
          <p className="text-xs text-[#637083] dark:text-slate-400 mt-1">
            {forecast?.historicalCompleted
              ? `Final recorded spend across ${forecast?.daysInMonth || 0} days • No future projections applied.`
              : `Day ${forecast?.elapsedDays || 0} of ${forecast?.daysInMonth || 0} • ${forecast?.remainingDays || 0} days remaining (excludes savings & dues).`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {forecast && (
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${riskMeta.classes}`}
            >
              <RiskIcon className="h-3.5 w-3.5" />
              <span>{riskMeta.label}</span>
            </span>
          )}

          {forecast && !forecast.historicalCompleted && (
            <button
              type="button"
              onClick={() => setShowSimulator((prev) => !prev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer ${
                showSimulator
                  ? 'bg-[#111317] text-white border-[#111317] dark:bg-[#00CAA7] dark:text-[#042F2E] dark:border-[#00CAA7]'
                  : 'bg-[#E3E7ED] dark:bg-slate-800 text-[#111923] dark:text-slate-200 border-[#CCD3DE] dark:border-slate-700'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{showSimulator ? 'Hide Simulator' : 'Simulate Scenario'}</span>
            </button>
          )}
        </div>
      </div>

      {isLoading || !forecast ? (
        <div className="p-10 text-center text-xs text-[#637083] dark:text-slate-400">
          Calculating month-end forecast...
        </div>
      ) : (
        <>
          {/* Forecast Breakdown Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {/* Actual vs Variable/Recurring */}
            <div className="p-4 rounded-[14px] bg-[#E5E9F0] dark:bg-slate-950/70 border border-[#CCD3DE] dark:border-slate-800 space-y-1">
              <p className="text-[11px] font-bold text-[#435269] dark:text-slate-400">
                Actual Expenses (Recorded)
              </p>
              <p className="text-xl font-black text-[#111923] dark:text-white tabular-nums">
                ₹{formatInr(forecast.actualExpenses)}
              </p>
              <p className="text-[11px] text-[#637083] dark:text-slate-400">
                Avg ₹{formatInr(forecast.averageDailySpending)}/day • Variable ₹{formatInr(forecast.variableActualExpenses)}
              </p>
            </div>

            {/* Projected Variable + Recurring */}
            <div className="p-4 rounded-[14px] bg-[#E5E9F0] dark:bg-slate-950/70 border border-[#CCD3DE] dark:border-slate-800 space-y-1">
              <p className="text-[11px] font-bold text-[#2D5F84] dark:text-sky-300">
                {forecast.historicalCompleted ? 'Remaining Projections' : 'Projected Remaining (Est.)'}
              </p>
              <p className="text-xl font-black text-[#2D5F84] dark:text-sky-300 tabular-nums">
                ₹
                {formatInr(
                  Number(forecast.projectedRemainingVariableExpenses || 0) +
                    Number(forecast.upcomingUnpaidRecurringBills || 0) +
                    Number(forecast.simulationExtraExpense || 0)
                )}
              </p>
              <p className="text-[11px] text-[#637083] dark:text-slate-400">
                Var (Est.) ₹{formatInr(forecast.projectedRemainingVariableExpenses)} • Bills ₹
                {formatInr(forecast.upcomingUnpaidRecurringBills)}
              </p>
            </div>

            {/* Separate Scheduled Debt Commitments (EMIs) & Month-End Expected */}
            <div className="p-4 rounded-[14px] bg-[#E5E9F0] dark:bg-slate-950/70 border border-[#CCD3DE] dark:border-slate-800 space-y-1">
              <p className="text-[11px] font-bold text-[#435269] dark:text-slate-400">
                {forecast.historicalCompleted ? 'Month-End Actual Total' : 'Expected Month-End (Est.)'}
              </p>
              <p className="text-xl font-black text-[#008F7B] dark:text-[#00CAA7] tabular-nums">
                ₹{formatInr(forecast.expectedMonthEndTotalCommitments)}
              </p>
              <p className="text-[11px] text-[#637083] dark:text-slate-400">
                Exp ₹{formatInr(forecast.expectedMonthEndExpenses)} + Unpaid EMIs ₹
                {formatInr(forecast.upcomingUnpaidEmis)}
              </p>
            </div>

            {/* Budget Remaining / Overspend & Previous Month Comparison */}
            <div className="p-4 rounded-[14px] bg-[#E5E9F0] dark:bg-slate-950/70 border border-[#CCD3DE] dark:border-slate-800 space-y-1">
              <p className="text-[11px] font-bold text-[#435269] dark:text-slate-400">
                {Number(forecast.potentialOverspending || 0) > 0
                  ? 'Potential Overspending (Est.)'
                  : 'Estimated Remaining Budget'}
              </p>
              <p
                className={`text-xl font-black tabular-nums ${
                  Number(forecast.potentialOverspending || 0) > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-[#111923] dark:text-white'
                }`}
              >
                {Number(forecast.monthlyBudget || 0) <= 0
                  ? 'No Budget'
                  : Number(forecast.potentialOverspending || 0) > 0
                  ? `-₹${formatInr(forecast.potentialOverspending)}`
                  : `₹${formatInr(forecast.estimatedRemainingBudget)}`}
              </p>
              <p className="text-[11px] text-[#637083] dark:text-slate-400">
                Prev month: ₹{formatInr(forecast.previousMonthTotal)}
                {forecast.projectedVsPreviousMonthPct !== null &&
                  forecast.projectedVsPreviousMonthPct !== undefined && (
                    <span className="ml-1 font-bold">
                      ({forecast.projectedVsPreviousMonthPct > 0 ? '+' : ''}
                      {forecast.projectedVsPreviousMonthPct}%)
                    </span>
                  )}
              </p>
            </div>
          </div>

          {/* Interactive Scenario Simulator */}
          {showSimulator && !forecast.historicalCompleted && (
            <div className="p-4 sm:p-5 rounded-[16px] bg-[#E3E7ED] dark:bg-slate-950/80 border border-[#CCD3DE] dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-[#008F7B] dark:text-[#00CAA7]" />
                  <h3 className="text-xs sm:text-sm font-extrabold text-[#111923] dark:text-white">
                    Interactive Scenario Simulator (Non-Persistent)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={resetSimulation}
                  className="text-xs font-bold text-[#435269] dark:text-slate-300 hover:text-rose-600 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#435269] dark:text-slate-300 mb-1">
                    Daily Spend Change ({dailyPctOffset > 0 ? `+${dailyPctOffset}%` : `${dailyPctOffset}%`})
                  </label>
                  <input
                    type="range"
                    min="-50"
                    max="100"
                    step="5"
                    value={dailyPctOffset}
                    onChange={(e) => setDailyPctOffset(Number(e.target.value))}
                    className="w-full accent-[#00B98B] cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#435269] dark:text-slate-300 mb-1">
                    Daily Rate Offset (₹/day)
                  </label>
                  <input
                    type="number"
                    step="10"
                    value={dailyAmtOffset}
                    onChange={(e) => setDailyAmtOffset(e.target.value)}
                    placeholder="e.g. -100 or 200"
                    className="w-full px-3 py-1.5 rounded-lg text-xs bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#435269] dark:text-slate-300 mb-1">
                    Hypothetical Upcoming Expense (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="50"
                    value={extraExpense}
                    onChange={(e) => setExtraExpense(e.target.value)}
                    placeholder="0"
                    className="w-full px-3 py-1.5 rounded-lg text-xs bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#435269] dark:text-slate-300 mb-1">
                    Simulated Monthly Budget (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="100"
                    value={budgetOverride}
                    onChange={(e) => setBudgetOverride(e.target.value)}
                    placeholder={String(baseForecast?.monthlyBudget || 0)}
                    className="w-full px-3 py-1.5 rounded-lg text-xs bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white"
                  />
                </div>
              </div>

              {(recurringCommitments.some((b) => !b.alreadyPaid) || emiCommitments.some((e) => !e.alreadyPaid)) && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-[#435269] dark:text-slate-300">
                    Include / Exclude Upcoming Unpaid Commitments:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {recurringCommitments
                      .filter((b) => !b.alreadyPaid)
                      .map((bill) => {
                        const included = !excludedBillIds.includes(bill.id);
                        return (
                          <button
                            key={`bill-${bill.id}`}
                            type="button"
                            onClick={() => toggleBillExcluded(bill.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                              included
                                ? 'bg-[#CDEFE4] text-[#006C60] border-[#00B98B]/40 dark:bg-emerald-500/20 dark:text-emerald-300'
                                : 'bg-[#EFF1F5] text-[#637083] border-[#CCD3DE] line-through dark:bg-slate-900 dark:text-slate-500 dark:border-slate-800'
                            }`}
                          >
                            Bill: {bill.title} (₹{Number(bill.amount).toLocaleString('en-IN')})
                          </button>
                        );
                      })}
                    {emiCommitments
                      .filter((e) => !e.alreadyPaid)
                      .map((emi) => {
                        const included = !excludedEmiIds.includes(emi.id);
                        return (
                          <button
                            key={`emi-${emi.id}`}
                            type="button"
                            onClick={() => toggleEmiExcluded(emi.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                              included
                                ? 'bg-[#DAE7F0] text-[#2D5F84] border-sky-500/40 dark:bg-sky-500/20 dark:text-sky-300'
                                : 'bg-[#EFF1F5] text-[#637083] border-[#CCD3DE] line-through dark:bg-slate-900 dark:text-slate-500 dark:border-slate-800'
                            }`}
                          >
                            EMI: {emi.title} (₹{Number(emi.amount).toLocaleString('en-IN')})
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={simulateMutation.isPending}
                  onClick={() => runSimulation()}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#00B98B] hover:bg-[#059669] disabled:opacity-50 text-[#071C17] cursor-pointer"
                >
                  {simulateMutation.isPending ? 'Simulating...' : 'Apply Scenario'}
                </button>
              </div>
            </div>
          )}

          {/* Actual vs Projected Cumulative Line Chart */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#111923] dark:text-slate-200 flex items-center gap-1.5">
                <TrendingUp className="h-3.5 w-3.5 text-[#008F7B]" />
                Actual vs Projected Cumulative Spend
              </span>
              <div className="flex items-center gap-4 text-[11px] font-semibold text-[#435269] dark:text-slate-400">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-4 rounded bg-[#00B98B] inline-block" /> Actual
                </span>
                {!forecast.historicalCompleted && (
                  <span className="flex items-center gap-1.5">
                    <span className="h-0.5 w-4 border-t-2 border-dashed border-[#1674B9] inline-block" /> Projected (Est.)
                  </span>
                )}
                {Number(forecast.monthlyBudget || 0) > 0 && (
                  <span className="flex items-center gap-1.5">
                    <span className="h-0.5 w-4 border-t-2 border-dotted border-amber-500 inline-block" /> Budget
                  </span>
                )}
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={seriesData} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={isDark ? '#1E293B' : '#CBD5E1'}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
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
                    formatter={(val, name) => [
                      `₹${formatInr(val)}`,
                      name === 'actualNum' ? 'Actual Cumulative' : 'Projected Cumulative (Est.)',
                    ]}
                    labelFormatter={(label) => `Day ${label}`}
                    contentStyle={{
                      backgroundColor: isDark ? '#0f172a' : '#eff1f5',
                      borderColor: isDark ? '#334155' : '#ccd3de',
                      color: isDark ? '#f8fafc' : '#111923',
                      borderRadius: '12px',
                      fontSize: '12px',
                      fontWeight: '600',
                    }}
                  />
                  {Number(forecast.monthlyBudget || 0) > 0 && (
                    <ReferenceLine
                      y={Number(forecast.monthlyBudget)}
                      stroke="#F59E0B"
                      strokeDasharray="4 4"
                    />
                  )}
                  <Line
                    type="monotone"
                    dataKey="actualNum"
                    stroke="#00B98B"
                    strokeWidth={2.5}
                    dot={false}
                    connectNulls={false}
                  />
                  {!forecast.historicalCompleted && (
                    <Line
                      type="monotone"
                      dataKey="projectedNum"
                      stroke="#1674B9"
                      strokeWidth={2.5}
                      strokeDasharray="5 4"
                      dot={false}
                      connectNulls={false}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
