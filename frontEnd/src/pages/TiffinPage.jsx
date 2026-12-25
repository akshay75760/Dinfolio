import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { NavLink } from 'react-router-dom';
import {
  UtensilsCrossed,
  ArrowLeft,
  Sun,
  Moon,
  Check,
  Clock,
  CalendarDays,
  Download,
  IndianRupee,
  Edit2,
} from 'lucide-react';
import apiClient from '../api/apiClient';

export default function TiffinPage({
  embedded = false,
  controlledMonth = null,
  onMonthChange = null,
  exportTrigger = 0,
}) {
  const queryClient = useQueryClient();

  const currentMonth = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  })
    .format(new Date())
    .substring(0, 7);

  const todayIst = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  const [localMonth, setLocalMonth] = useState(currentMonth);
  const selectedMonth = controlledMonth || localMonth;
  const setSelectedMonth = (nextMonth) => {
    if (onMonthChange) {
      onMonthChange(nextMonth);
    } else {
      setLocalMonth(nextMonth);
    }
  };
  const [downloading, setDownloading] = useState(false);
  const [isEditingRate, setIsEditingRate] = useState(false);
  const [rateInput, setRateInput] = useState('');
  const lastExportTriggerRef = useRef(exportTrigger);

  const { data, isLoading } = useQuery({
    queryKey: ['tiffin', selectedMonth],
    queryFn: async () => {
      const res = await apiClient.get('/api/v1/tiffin', {
        params: { month: selectedMonth },
      });
      return res.data;
    },
  });

  const updateRateMutation = useMutation({
    mutationFn: async (rateVal) => {
      const res = await apiClient.patch('/api/v1/tiffin/rate', { rate: rateVal });
      return res.data;
    },
    onSuccess: () => {
      setIsEditingRate(false);
      queryClient.invalidateQueries({ queryKey: ['tiffin'] });
    },
  });

  const handleExportCsv = async () => {
    try {
      setDownloading(true);
      const res = await apiClient.get('/api/v1/tiffin/export', {
        params: { month: selectedMonth },
        responseType: 'blob',
      });
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `dinfolio_tiffin_${selectedMonth}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      alert('Failed to export tiffin CSV');
    } finally {
      setDownloading(false);
    }
  };

  useEffect(() => {
    if (exportTrigger > lastExportTriggerRef.current) {
      lastExportTriggerRef.current = exportTrigger;
      handleExportCsv();
    }
  }, [exportTrigger]);

  const toggleMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await apiClient.put('/api/v1/tiffin/toggle', payload);
      return res.data;
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: ['tiffin', selectedMonth] });
      const prevData = queryClient.getQueryData(['tiffin', selectedMonth]);

      if (prevData && Array.isArray(prevData.days)) {
        const nowTime = new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }).format(new Date());

        const defaultRate = Number(prevData.mealRate ?? 70);

        const updatedDays = prevData.days.map((day) => {
          if (day.date !== payload.date) return day;

          if (payload.mealType === 'LUNCH') {
            const nextReceived =
              payload.received !== undefined ? payload.received : !day.lunchReceived;
            return {
              ...day,
              lunchReceived: nextReceived,
              lunchTime: nextReceived
                ? payload.time || day.lunchTime || nowTime
                : null,
              lunchNote: nextReceived
                ? payload.note !== undefined
                  ? payload.note
                  : day.lunchNote
                : null,
              lunchPrice: nextReceived
                ? payload.price !== undefined
                  ? payload.price
                  : day.lunchPrice ?? defaultRate
                : null,
            };
          } else {
            const nextReceived =
              payload.received !== undefined ? payload.received : !day.dinnerReceived;
            return {
              ...day,
              dinnerReceived: nextReceived,
              dinnerTime: nextReceived
                ? payload.time || day.dinnerTime || nowTime
                : null,
              dinnerNote: nextReceived
                ? payload.note !== undefined
                  ? payload.note
                  : day.dinnerNote
                : null,
              dinnerPrice: nextReceived
                ? payload.price !== undefined
                  ? payload.price
                  : day.dinnerPrice ?? defaultRate
                : null,
            };
          }
        });

        const totalLunch = updatedDays.filter((d) => d.lunchReceived).length;
        const totalDinner = updatedDays.filter((d) => d.dinnerReceived).length;
        const daysWithMeals = updatedDays.filter(
          (d) => d.lunchReceived || d.dinnerReceived
        ).length;
        const estimatedBill = updatedDays.reduce((sum, d) => {
          const lp = d.lunchReceived ? Number(d.lunchPrice ?? defaultRate) : 0;
          const dp = d.dinnerReceived ? Number(d.dinnerPrice ?? defaultRate) : 0;
          return sum + lp + dp;
        }, 0);

        queryClient.setQueryData(['tiffin', selectedMonth], {
          ...prevData,
          totalLunch,
          totalDinner,
          totalMeals: totalLunch + totalDinner,
          daysWithMeals,
          estimatedBill,
          days: updatedDays,
        });
      }

      return { prevData };
    },
    onError: (_err, _payload, context) => {
      if (context?.prevData) {
        queryClient.setQueryData(['tiffin', selectedMonth], context.prevData);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['tiffin', selectedMonth] });
    },
  });

  const days = Array.isArray(data?.days) ? data.days : [];
  const totalLunch = data?.totalLunch || 0;
  const totalDinner = data?.totalDinner || 0;
  const totalMeals = data?.totalMeals || 0;
  const daysWithMeals = data?.daysWithMeals || 0;
  const mealRate = Number(data?.mealRate ?? 70);
  const estimatedBill = Number(data?.estimatedBill ?? totalMeals * mealRate);

  const formatDayLabel = (isoDate) => {
    const [y, m, d] = isoDate.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const datePart = new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      timeZone: 'UTC',
    }).format(dt);
    const weekdayPart = new Intl.DateTimeFormat('en-IN', {
      weekday: 'short',
      timeZone: 'UTC',
    }).format(dt);
    return { datePart, weekdayPart };
  };

  return (
    <div className="space-y-6">
      {/* =========================================================================
          1. UNIFIED HEADER WITH BACK BUTTON & MONTH PICKER (standalone only)
          ========================================================================= */}
      {!embedded && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 sm:p-7 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none transition-all">
          <div>
            <div className="mb-2">
              <NavLink
                to="/expenses?tab=tiffin"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#435269] dark:text-[#91A8BF] hover:text-[#111923] dark:hover:text-white transition"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Expenses</span>
              </NavLink>
            </div>
            <div className="flex items-center gap-2.5 mb-1.5">
              <div className="w-8 h-8 rounded-lg bg-[#DCEBE6] dark:bg-emerald-500/15 flex items-center justify-center">
                <UtensilsCrossed className="h-4 w-4 text-[#245D51] dark:text-emerald-400" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111923] dark:text-[#F3F7FC]">
                Manage Tiffin
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-[#435269] dark:text-[#91A8BF] font-medium">
              Track daily Lunch &amp; Dinner tiffins from the 1st to the last day of each month.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-[#E3E7ED] dark:bg-slate-800 border border-[#CCD3DE] dark:border-slate-700 text-[#111923] dark:text-white rounded-[11px] px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#245C73] cursor-pointer"
            />
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={downloading}
              className="bg-[#111317] hover:bg-[#282D34] text-white font-bold text-xs sm:text-sm px-4 py-2.5 rounded-[11px] shadow-sm transition active:scale-[0.99] flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Download className="h-4 w-4 shrink-0 text-white" />
              <span>{downloading ? 'Exporting...' : 'Export CSV'}</span>
            </button>
          </div>
        </div>
      )}

      {/* =========================================================================
          2. FIVE SUMMARY KPI CARDS (INCLUDING MONTHLY BILL CALCULATOR)
          ========================================================================= */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none">
          <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
            Total Tiffins ({selectedMonth})
          </p>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#111923] dark:text-[#F3F7FC] mt-1 tabular-nums">
            {totalMeals}
          </p>
          <p className="text-[11px] text-[#637083] dark:text-slate-400 mt-1.5 font-medium">
            {daysWithMeals} / {days.length} active days
          </p>
        </div>

        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-[#F0E5D8] dark:bg-amber-500/15 border border-[#E0D0BE] dark:border-amber-500/30 flex items-center justify-center text-[#885D2E] dark:text-amber-400 shrink-0">
            <Sun className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
              Lunch Received
            </p>
            <p className="text-xl sm:text-2xl font-extrabold text-[#111923] dark:text-[#F3F7FC] mt-0.5 tabular-nums">
              {totalLunch}
            </p>
          </div>
        </div>

        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-[#DAE7F0] dark:bg-indigo-500/15 border border-[#C2D6E6] dark:border-indigo-500/30 flex items-center justify-center text-[#2D5F84] dark:text-indigo-400 shrink-0">
            <Moon className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
              Dinner Received
            </p>
            <p className="text-xl sm:text-2xl font-extrabold text-[#111923] dark:text-[#F3F7FC] mt-0.5 tabular-nums">
              {totalDinner}
            </p>
          </div>
        </div>

        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none col-span-2 lg:col-span-2 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF] flex items-center gap-1.5">
              <IndianRupee className="h-3.5 w-3.5 text-[#008F7B] dark:text-emerald-400" />
              <span>Estimated Monthly Bill</span>
            </p>
            {!isEditingRate ? (
              <button
                type="button"
                onClick={() => {
                  setRateInput(String(mealRate));
                  setIsEditingRate(true);
                }}
                className="text-[11px] font-bold text-[#008F7B] dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Edit2 className="h-3 w-3" />
                <span>₹{mealRate}/meal</span>
              </button>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const parsed = parseFloat(rateInput);
                  if (!isNaN(parsed) && parsed >= 0) {
                    updateRateMutation.mutate(parsed);
                  }
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={rateInput}
                  onChange={(e) => setRateInput(e.target.value)}
                  className="w-20 bg-[#E3E7ED] dark:bg-slate-800 border border-[#CCD3DE] dark:border-slate-700 rounded-lg px-2 py-1 text-xs font-bold text-[#111923] dark:text-white"
                />
                <button
                  type="submit"
                  disabled={updateRateMutation.isPending}
                  className="px-2 py-1 rounded-lg bg-[#00B98B] text-[#071C17] text-[11px] font-bold cursor-pointer"
                >
                  Save
                </button>
              </form>
            )}
          </div>
          <p className="text-2xl sm:text-3xl font-black text-[#111923] dark:text-[#F3F7FC] mt-1 tabular-nums">
            ₹{estimatedBill.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <p className="text-[11px] text-[#637083] dark:text-slate-400 mt-1 font-medium">
            {totalMeals} meals × ₹{mealRate} base rate (extra items noted below)
          </p>
        </div>
      </div>

      {/* =========================================================================
          3. MONTHLY TIFFIN LOG (1ST TO LAST DATE)
          ========================================================================= */}
      <div className="rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[#CCD3DE] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#111923] dark:text-[#F3F7FC]">
              Daily Tiffin Register ({selectedMonth})
            </h2>
            <p className="text-xs text-[#435269] dark:text-[#91A8BF] mt-0.5">
              Tap Lunch or Dinner to mark received and automatically record the time (editable).
            </p>
          </div>
          <span className="text-xs font-semibold text-[#637083] dark:text-slate-400">
            {days.length} days in month
          </span>
        </div>

        {isLoading ? (
          <div className="p-12 text-center text-xs text-[#637083] dark:text-slate-500 animate-pulse">
            Loading monthly tiffin schedule...
          </div>
        ) : (
          <div className="divide-y divide-[#CCD3DE]/80 dark:divide-slate-800/60">
            {days.map((day) => {
              const { datePart, weekdayPart } = formatDayLabel(day.date);
              const isToday = day.date === todayIst;

              return (
                <div
                  key={day.date}
                  className={`p-4 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-3 transition ${
                    isToday
                      ? 'bg-[#DCEBE6]/60 dark:bg-emerald-500/10'
                      : 'hover:bg-[#E3E7ED]/40 dark:hover:bg-slate-800/30'
                  }`}
                >
                  {/* Date & Weekday */}
                  <div className="flex items-center gap-3 min-w-[150px]">
                    <div
                      className={`px-2.5 py-1.5 rounded-[10px] border text-center min-w-[68px] ${
                        isToday
                          ? 'bg-[#111317] text-white border-[#111317]'
                          : 'bg-[#E3E7ED] dark:bg-slate-800 text-[#111923] dark:text-slate-200 border-[#CCD3DE] dark:border-slate-700'
                      }`}
                    >
                      <p className="text-xs font-extrabold leading-tight">{datePart}</p>
                      <p
                        className={`text-[10px] font-semibold ${
                          isToday ? 'text-emerald-300' : 'text-[#637083] dark:text-slate-400'
                        }`}
                      >
                        {weekdayPart}
                      </p>
                    </div>
                    {isToday && (
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#00B98B] text-[#071C17]">
                        Today
                      </span>
                    )}
                  </div>

                  {/* Lunch & Dinner Controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 max-w-2xl">
                    {/* LUNCH */}
                    <div
                      className={`flex flex-col gap-2 p-2.5 rounded-[12px] border transition ${
                        day.lunchReceived
                          ? 'bg-[#DCEBE6] dark:bg-emerald-500/15 border-[#00B98B]/50 dark:border-emerald-500/40'
                          : 'bg-[#E3E7ED]/70 dark:bg-slate-950/70 border-[#CCD3DE] dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            toggleMutation.mutate({ date: day.date, mealType: 'LUNCH' })
                          }
                          className="flex items-center gap-2.5 cursor-pointer text-left flex-1 min-w-0"
                        >
                          <div
                            className={`h-6 w-6 rounded-lg flex items-center justify-center border transition shrink-0 ${
                              day.lunchReceived
                                ? 'bg-[#00B98B] border-[#00B98B] text-[#071C17]'
                                : 'bg-white/80 dark:bg-slate-900 border-[#B6C0CD] dark:border-slate-700'
                            }`}
                          >
                            {day.lunchReceived && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <Sun className="h-3.5 w-3.5 text-[#885D2E] dark:text-amber-400" />
                              <span className="text-xs font-bold text-[#111923] dark:text-white">
                                Lunch
                              </span>
                            </div>
                            <p className="text-[10px] font-medium text-[#435269] dark:text-slate-400">
                              {day.lunchReceived ? 'Received' : 'Tap to mark'}
                            </p>
                          </div>
                        </button>

                        {day.lunchReceived && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <div className="flex items-center gap-0.5 bg-white/90 dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-700 rounded-lg px-1.5 py-1">
                              <span className="text-[11px] font-bold text-[#637083] dark:text-slate-400">₹</span>
                              <input
                                key={`lunch-price-${day.date}-${day.lunchPrice ?? mealRate}`}
                                type="number"
                                min="0"
                                step="1"
                                defaultValue={day.lunchPrice ?? mealRate}
                                onBlur={(e) => {
                                  const val = parseFloat(e.target.value);
                                  const current = Number(day.lunchPrice ?? mealRate);
                                  if (!isNaN(val) && val >= 0 && val !== current) {
                                    toggleMutation.mutate({
                                      date: day.date,
                                      mealType: 'LUNCH',
                                      received: true,
                                      price: val,
                                    });
                                  }
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') e.currentTarget.blur();
                                }}
                                aria-label={`Lunch price for ${day.date}`}
                                className="w-12 bg-transparent text-[11px] font-bold text-[#111923] dark:text-white focus:outline-none tabular-nums"
                              />
                            </div>
                            <Clock className="h-3 w-3 text-[#435269] dark:text-slate-400" />
                            <input
                              type="time"
                              value={day.lunchTime || ''}
                              onChange={(e) =>
                                toggleMutation.mutate({
                                  date: day.date,
                                  mealType: 'LUNCH',
                                  received: true,
                                  time: e.target.value,
                                })
                              }
                              aria-label={`Lunch time for ${day.date}`}
                              className="bg-white/90 dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-700 rounded-lg px-2 py-1 text-[11px] font-bold text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                            />
                          </div>
                        )}
                      </div>

                      {day.lunchReceived && (
                        <input
                          key={`lunch-note-${day.date}-${day.lunchNote || ''}`}
                          type="text"
                          maxLength={150}
                          defaultValue={day.lunchNote || ''}
                          placeholder="Add a note about your meal (optional)"
                          onBlur={(e) => {
                            const val = e.target.value.trim();
                            if (val !== (day.lunchNote || '')) {
                              toggleMutation.mutate({
                                date: day.date,
                                mealType: 'LUNCH',
                                received: true,
                                note: val,
                              });
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.currentTarget.blur();
                            }
                          }}
                          aria-label={`Lunch note for ${day.date}`}
                          className="w-full bg-white/80 dark:bg-slate-900/90 border border-[#CCD3DE] dark:border-slate-700 rounded-lg px-2.5 py-1 text-[11px] text-[#111923] dark:text-slate-200 placeholder-[#637083] dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                        />
                      )}
                    </div>

                    {/* DINNER */}
                    <div
                      className={`flex flex-col gap-2 p-2.5 rounded-[12px] border transition ${
                        day.dinnerReceived
                          ? 'bg-[#DCEBE6] dark:bg-emerald-500/15 border-[#00B98B]/50 dark:border-emerald-500/40'
                          : 'bg-[#E3E7ED]/70 dark:bg-slate-950/70 border-[#CCD3DE] dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            toggleMutation.mutate({ date: day.date, mealType: 'DINNER' })
                          }
                          className="flex items-center gap-2.5 cursor-pointer text-left flex-1 min-w-0"
                        >
                          <div
                            className={`h-6 w-6 rounded-lg flex items-center justify-center border transition shrink-0 ${
                              day.dinnerReceived
                                ? 'bg-[#00B98B] border-[#00B98B] text-[#071C17]'
                                : 'bg-white/80 dark:bg-slate-900 border-[#B6C0CD] dark:border-slate-700'
                            }`}
                          >
                            {day.dinnerReceived && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <Moon className="h-3.5 w-3.5 text-[#2D5F84] dark:text-indigo-400" />
                              <span className="text-xs font-bold text-[#111923] dark:text-white">
                                Dinner
                              </span>
                            </div>
                            <p className="text-[10px] font-medium text-[#435269] dark:text-slate-400">
                              {day.dinnerReceived ? 'Received' : 'Tap to mark'}
                            </p>
                          </div>
                        </button>

                        {day.dinnerReceived && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <div className="flex items-center gap-0.5 bg-white/90 dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-700 rounded-lg px-1.5 py-1">
                              <span className="text-[11px] font-bold text-[#637083] dark:text-slate-400">₹</span>
                              <input
                                key={`dinner-price-${day.date}-${day.dinnerPrice ?? mealRate}`}
                                type="number"
                                min="0"
                                step="1"
                                defaultValue={day.dinnerPrice ?? mealRate}
                                onBlur={(e) => {
                                  const val = parseFloat(e.target.value);
                                  const current = Number(day.dinnerPrice ?? mealRate);
                                  if (!isNaN(val) && val >= 0 && val !== current) {
                                    toggleMutation.mutate({
                                      date: day.date,
                                      mealType: 'DINNER',
                                      received: true,
                                      price: val,
                                    });
                                  }
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') e.currentTarget.blur();
                                }}
                                aria-label={`Dinner price for ${day.date}`}
                                className="w-12 bg-transparent text-[11px] font-bold text-[#111923] dark:text-white focus:outline-none tabular-nums"
                              />
                            </div>
                            <Clock className="h-3 w-3 text-[#435269] dark:text-slate-400" />
                            <input
                              type="time"
                              value={day.dinnerTime || ''}
                              onChange={(e) =>
                                toggleMutation.mutate({
                                  date: day.date,
                                  mealType: 'DINNER',
                                  received: true,
                                  time: e.target.value,
                                })
                              }
                              aria-label={`Dinner time for ${day.date}`}
                              className="bg-white/90 dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-700 rounded-lg px-2 py-1 text-[11px] font-bold text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                            />
                          </div>
                        )}
                      </div>

                      {day.dinnerReceived && (
                        <input
                          key={`dinner-note-${day.date}-${day.dinnerNote || ''}`}
                          type="text"
                          maxLength={150}
                          defaultValue={day.dinnerNote || ''}
                          placeholder="Add a note about your meal (optional)"
                          onBlur={(e) => {
                            const val = e.target.value.trim();
                            if (val !== (day.dinnerNote || '')) {
                              toggleMutation.mutate({
                                date: day.date,
                                mealType: 'DINNER',
                                received: true,
                                note: val,
                              });
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.currentTarget.blur();
                            }
                          }}
                          aria-label={`Dinner note for ${day.date}`}
                          className="w-full bg-white/80 dark:bg-slate-900/90 border border-[#CCD3DE] dark:border-slate-700 rounded-lg px-2.5 py-1 text-[11px] text-[#111923] dark:text-slate-200 placeholder-[#637083] dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                        />
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
