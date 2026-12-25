import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  CheckSquare,
  Flame,
  Award,
  Plus,
  Archive,
  ArchiveRestore,
  X,
  Check,
  AlertCircle,
  Calendar,
  CalendarRange,
  Download,
  Edit2,
  Trash2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import apiClient from '../api/apiClient';
import WeeklyReviewPage from './WeeklyReviewPage';

const DAYS_OF_WEEK = [
  { key: 'MON', label: 'Mon', full: 'Monday' },
  { key: 'TUE', label: 'Tue', full: 'Tuesday' },
  { key: 'WED', label: 'Wed', full: 'Wednesday' },
  { key: 'THU', label: 'Thu', full: 'Thursday' },
  { key: 'FRI', label: 'Fri', full: 'Friday' },
  { key: 'SAT', label: 'Sat', full: 'Saturday' },
  { key: 'SUN', label: 'Sun', full: 'Sunday' },
];

export default function TargetsPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab')?.toUpperCase();
  const [activeSection, setActiveSection] = useState(
    initialTab === 'WEEKLY' ? 'WEEKLY' : 'TARGETS'
  );
  const [weeklyExportTrigger, setWeeklyExportTrigger] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTarget, setEditingTarget] = useState(null);
  const [showArchived, setShowArchived] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('HEALTH');
  const [frequency, setFrequency] = useState('DAILY'); // 'DAILY' | 'SPECIFIC_DAYS' | 'ONCE'
  const [selectedDays, setSelectedDays] = useState(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']);
  const [sortOrder, setSortOrder] = useState('0');
  const [formError, setFormError] = useState('');

  // 1. Fetch Today Targets & Streaks
  const { data: todayData, isLoading: isTodayLoading } = useQuery({
    queryKey: ['targets', 'today'],
    queryFn: async () => {
      const res = await apiClient.get('/api/v1/targets/today');
      return res.data;
    },
  });

  // 2. Fetch Master Target List
  const { data: masterTargets, isLoading: isMasterLoading } = useQuery({
    queryKey: ['targets', 'master', showArchived],
    queryFn: async () => {
      const res = await apiClient.get('/api/v1/targets', {
        params: { includeArchived: true },
      });
      return res.data;
    },
  });

  // 1-Tap Toggle Mutation with Optimistic Update
  const toggleMutation = useMutation({
    mutationFn: async (targetId) => {
      return apiClient.put(`/api/v1/targets/${targetId}/toggle`);
    },
    onMutate: async (targetId) => {
      await queryClient.cancelQueries({ queryKey: ['targets', 'today'] });
      const prevData = queryClient.getQueryData(['targets', 'today']);

      if (prevData) {
        const updatedItems = prevData.items.map((item) =>
          item.id === targetId ? { ...item, completed: !item.completed } : item
        );
        const completedCount = updatedItems.filter((i) => i.completed).length;
        const scorePct =
          prevData.totalCount > 0
            ? Math.round((completedCount / prevData.totalCount) * 1000) / 10
            : 0;

        queryClient.setQueryData(['targets', 'today'], {
          ...prevData,
          completedCount,
          scorePct,
          items: updatedItems,
        });
      }
      return { prevData };
    },
    onError: (err, targetId, context) => {
      if (context?.prevData) {
        queryClient.setQueryData(['targets', 'today'], context.prevData);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['targets', 'today'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  // Create Target Mutation
  const createMutation = useMutation({
    mutationFn: async (payload) => {
      return apiClient.post('/api/v1/targets', payload);
    },
    onSuccess: () => {
      closeModal();
      queryClient.invalidateQueries({ queryKey: ['targets'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      setFormError(err.response?.data?.detail || 'Failed to create target');
    },
  });

  // Update Target Mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }) => {
      return apiClient.put(`/api/v1/targets/${id}`, payload);
    },
    onSuccess: () => {
      closeModal();
      queryClient.invalidateQueries({ queryKey: ['targets'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      setFormError(err.response?.data?.detail || 'Failed to update target');
    },
  });

  // Archive Target Mutation
  const archiveMutation = useMutation({
    mutationFn: async (id) => {
      return apiClient.patch(`/api/v1/targets/${id}/archive`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['targets'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  // Delete Target Mutation
  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      return apiClient.delete(`/api/v1/targets/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['targets'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const openAddModal = () => {
    setEditingTarget(null);
    setTitle('');
    setCategory('HEALTH');
    setFrequency('DAILY');
    setSelectedDays(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']);
    setSortOrder('0');
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (target) => {
    setEditingTarget(target);
    setTitle(target.title || '');
    setCategory(target.category || 'HEALTH');
    const freq = target.frequency || 'DAILY';
    setFrequency(freq);

    if (target.daysOfWeek) {
      const days = target.daysOfWeek.split(',').map((d) => d.trim().toUpperCase());
      setSelectedDays(days.length > 0 ? days : ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']);
    } else {
      setSelectedDays(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']);
    }

    setSortOrder(String(target.sortOrder ?? 0));
    setFormError('');
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingTarget(null);
    setFormError('');
  };

  const toggleDay = (dayKey) => {
    if (selectedDays.includes(dayKey)) {
      if (selectedDays.length === 1) return; // Keep at least one day
      setSelectedDays(selectedDays.filter((d) => d !== dayKey));
    } else {
      setSelectedDays([...selectedDays, dayKey]);
    }
  };

  const selectPreset = (type) => {
    if (type === 'ALL') {
      setSelectedDays(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']);
    } else if (type === 'WEEKDAYS') {
      setSelectedDays(['MON', 'TUE', 'WED', 'THU', 'FRI']);
    } else if (type === 'WEEKENDS') {
      setSelectedDays(['SAT', 'SUN']);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setFormError('');

    if (!title.trim()) {
      setFormError('Please enter a target title');
      return;
    }

    let finalDays = 'MON,TUE,WED,THU,FRI,SAT,SUN';
    if (frequency === 'SPECIFIC_DAYS') {
      if (selectedDays.length === 0) {
        setFormError('Please select at least one day of the week');
        return;
      }
      finalDays = selectedDays.join(',');
    }

    const payload = {
      title: title.trim(),
      category: category.trim(),
      frequency,
      daysOfWeek: finalDays,
      sortOrder: parseInt(sortOrder, 10) || 0,
    };

    if (editingTarget) {
      updateMutation.mutate({ id: editingTarget.id, payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleDelete = (target) => {
    if (window.confirm(`Permanently delete habit "${target.title}" and its completion history?`)) {
      deleteMutation.mutate(target.id);
    }
  };

  const formatSchedule = (freq, days) => {
    if (freq === 'ONCE') return '⚡ Today Only';
    if (!freq || freq === 'DAILY') return '🗓️ Daily (Mon–Sun)';

    const list = (days || '').split(',').map((d) => d.trim().toUpperCase());
    if (list.length === 7) return '🗓️ Daily (Mon–Sun)';
    if (list.length === 5 && !list.includes('SAT') && !list.includes('SUN')) return '💼 Weekdays (Mon–Fri)';
    if (list.length === 2 && list.includes('SAT') && list.includes('SUN')) return '🏖️ Weekends (Sat–Sun)';
    return `📅 ${list.join(', ')}`;
  };

  const currentStreak = todayData?.currentStreak || 0;
  const bestStreak = todayData?.bestStreak || 0;
  const completedCount = todayData?.completedCount || 0;
  const totalCount = todayData?.totalCount || 0;
  const scorePct = todayData?.scorePct || 0;
  const filteredMaster = (masterTargets || []).filter((t) => showArchived || t.isActive);

  return (
    <div className="space-y-6">
      {/* =========================================================================
          1. UNIFIED HEADER WITH SECTION SWITCHER & FIXED-WIDTH ACTION
          ========================================================================= */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 sm:p-7 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none transition-all">
        <div>
          <div className="flex items-center gap-2.5 mb-1.5">
            <div className="w-8 h-8 rounded-lg bg-[#DCEBE6] dark:bg-emerald-500/15 flex items-center justify-center">
              <CheckSquare className="h-4 w-4 text-[#245D51] dark:text-emerald-400" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111923] dark:text-[#F3F7FC]">
              Daily Targets
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#435269] dark:text-[#91A8BF] font-medium">
            Define daily or weekly habits &amp; review your weekly progress • 1-tap check-off
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
          {/* Section Switcher */}
          <div className="flex p-1 rounded-[12px] bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 overflow-x-auto shrink-0">
            <button
              type="button"
              onClick={() => {
                setWeeklyExportTrigger(0);
                setActiveSection('TARGETS');
              }}
              className={`px-3.5 py-1.5 rounded-[9px] text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                activeSection === 'TARGETS'
                  ? 'bg-[#111317] text-white shadow-sm'
                  : 'text-[#435269] dark:text-slate-400'
              }`}
            >
              Daily Targets
            </button>
            <button
              type="button"
              onClick={() => {
                setWeeklyExportTrigger(0);
                setActiveSection('WEEKLY');
              }}
              className={`px-3.5 py-1.5 rounded-[9px] text-xs font-bold transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeSection === 'WEEKLY'
                  ? 'bg-[#111317] text-white shadow-sm'
                  : 'text-[#435269] dark:text-slate-400'
              }`}
            >
              <CalendarRange className="h-3.5 w-3.5" />
              <span>Weekly Review</span>
            </button>
          </div>

          {/* Fixed-Width Header Action Container */}
          <div className="w-full sm:w-[152px] shrink-0">
            <button
              type="button"
              onClick={() => {
                if (activeSection === 'TARGETS') {
                  openAddModal();
                } else {
                  setWeeklyExportTrigger((n) => n + 1);
                }
              }}
              className="w-full h-10 bg-[#00B98B] hover:bg-[#059669] text-[#071C17] font-bold text-xs sm:text-sm px-4 rounded-[11px] shadow-sm transition active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              {activeSection === 'TARGETS' ? (
                <>
                  <Plus className="h-4 w-4 shrink-0 text-[#071C17]" />
                  <span>Add Habit</span>
                </>
              ) : (
                <>
                  <Download className="h-4 w-4 shrink-0 text-[#071C17]" />
                  <span>Export CSV</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {activeSection === 'WEEKLY' ? (
        <WeeklyReviewPage embedded exportTrigger={weeklyExportTrigger} />
      ) : (
        <>

      {/* =========================================================================
          2. FOUR ALIGNED KPI CARDS
          ========================================================================= */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Completed Today */}
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none flex flex-col justify-between">
          <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
            Completed Today
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111923] dark:text-[#F3F7FC] tabular-nums">
              {completedCount}
            </span>
            <span className="text-xs font-semibold text-[#637083] dark:text-slate-400">
              / {totalCount} habits
            </span>
          </div>
          <div className="mt-3 w-full bg-[#D5DDE6] dark:bg-slate-800 h-2 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#00B98B] transition-all duration-500 rounded-full"
              style={{ width: `${Math.min(scorePct, 100)}%` }}
            />
          </div>
        </div>

        {/* Card 2: Completion Score */}
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none flex flex-col justify-between">
          <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
            Consistency Score
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111923] dark:text-[#F3F7FC] tabular-nums">
              {scorePct}%
            </span>
          </div>
          <p className="text-[11px] text-[#637083] dark:text-slate-400 mt-3 font-medium">
            {scorePct === 100
              ? '🎉 All habits checked!'
              : scorePct >= 50
              ? 'Solid momentum today'
              : 'Keep going step by step'}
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
              {currentStreak} {currentStreak === 1 ? 'Day' : 'Days'}
            </p>
          </div>
        </div>

        {/* Card 4: Best Streak (90d) */}
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
            <Award className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
              Best Streak (90d)
            </p>
            <p className="text-xl sm:text-2xl font-extrabold text-[#111923] dark:text-[#F3F7FC] mt-0.5 tabular-nums">
              {bestStreak} {bestStreak === 1 ? 'Day' : 'Days'}
            </p>
          </div>
        </div>
      </div>

      {/* =========================================================================
          3. TODAY'S 1-TAP HABIT CHECKLIST CARD
          ========================================================================= */}
      <div className="p-6 sm:p-7 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#111923] dark:text-[#F3F7FC] flex items-center gap-2">
              <span>Today's Scheduled Commitments</span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#E3E7ED] dark:bg-slate-800 text-[#435269] dark:text-slate-300 border border-[#CCD3DE] dark:border-slate-700">
                {todayData?.items?.length || 0}
              </span>
            </h2>
            <p className="text-xs text-[#435269] dark:text-[#91A8BF] mt-0.5">
              1-tap to toggle completion status. Streaks update automatically at midnight IST.
            </p>
          </div>

          <div className="text-xs font-medium text-[#637083] dark:text-slate-400">
            {completedCount} of {totalCount} completed ({scorePct}%)
          </div>
        </div>

        {isTodayLoading ? (
          <div className="p-12 text-center text-xs text-[#637083] dark:text-slate-500 animate-pulse">
            Loading scheduled commitments...
          </div>
        ) : !todayData?.items?.length ? (
          <div className="p-10 text-center rounded-[16px] border border-dashed border-[#CCD3DE] dark:border-slate-800 bg-[#E3E7ED]/50 dark:bg-slate-950/40">
            <CheckSquare className="h-8 w-8 text-[#637083] dark:text-slate-500 mx-auto mb-2 opacity-60" />
            <p className="text-sm font-bold text-[#111923] dark:text-slate-300">
              No habits scheduled for today
            </p>
            <p className="text-xs text-[#435269] dark:text-slate-400 mt-1 max-w-sm mx-auto">
              You're all clear today! Relax, or click "+ Add Habit" above to create daily or scheduled commitments.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {todayData.items.map((item) => (
              <div
                key={item.id}
                onClick={() => toggleMutation.mutate(item.id)}
                className={`p-4 rounded-[14px] border transition-all cursor-pointer select-none flex items-center justify-between gap-3 ${
                  item.completed
                    ? 'bg-[#DCEBE6] dark:bg-emerald-500/10 border-[#00B98B]/40 dark:border-emerald-500/30'
                    : 'bg-[#E3E7ED] dark:bg-slate-950 border-[#CCD3DE] dark:border-slate-800 hover:border-[#B6C0CD] dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {/* Large Comfortable Checkbox */}
                  <div
                    className={`h-7 w-7 rounded-[9px] flex items-center justify-center border transition-all shrink-0 ${
                      item.completed
                        ? 'bg-[#00B98B] border-[#00B98B] text-[#071C17]'
                        : 'border-[#B6C0CD] dark:border-slate-700 bg-white/80 dark:bg-slate-900'
                    }`}
                  >
                    {item.completed && <Check className="h-4 w-4 stroke-[3]" />}
                  </div>

                  <div className="min-w-0">
                    <p
                      className={`text-sm font-bold transition-all truncate ${
                        item.completed
                          ? 'line-through text-[#637083] dark:text-slate-400'
                          : 'text-[#111923] dark:text-[#F3F7FC]'
                      }`}
                    >
                      {item.title}
                    </p>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      {item.category && (
                        <span className="text-[10px] font-semibold text-[#435269] dark:text-slate-400 bg-white/70 dark:bg-slate-800/80 px-2 py-0.5 rounded border border-[#CCD3DE] dark:border-slate-700">
                          {item.category}
                        </span>
                      )}
                      <span className="text-[10px] font-semibold text-[#006C60] dark:text-teal-300 bg-[#CDEFE4] dark:bg-teal-500/15 px-2 py-0.5 rounded border border-[#00B98B]/30">
                        {item.frequency === 'SPECIFIC_DAYS'
                          ? formatSchedule(item.frequency, item.daysOfWeek)
                          : item.frequency === 'ONCE'
                          ? 'Today Only'
                          : 'Daily'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Status Pill */}
                <span
                  className={`text-xs font-bold px-3 py-1.5 rounded-[9px] shrink-0 text-[11px] transition ${
                    item.completed
                      ? 'bg-[#00B98B]/20 text-[#006C60] dark:text-teal-300'
                      : 'bg-[#CCD3DE] dark:bg-slate-800 text-[#435269] dark:text-slate-400'
                  }`}
                >
                  {item.completed ? 'Completed' : 'Tap to Complete'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* =========================================================================
          4. MASTER HABIT DEFINITIONS MANAGER (Edit / Archive / Delete)
          ========================================================================= */}
      <div className="rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[#CCD3DE] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#111923] dark:text-[#F3F7FC]">
              Master Habit Definitions
            </h2>
            <p className="text-xs text-[#435269] dark:text-[#91A8BF] mt-0.5">
              Configure repeat schedules. Soft-archiving retires habits cleanly without losing completion history.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowArchived(!showArchived)}
            className="text-xs font-semibold text-[#111923] dark:text-slate-300 bg-[#E3E7ED] dark:bg-slate-800 hover:bg-[#D5DDE6] dark:hover:bg-slate-700 px-3.5 py-1.5 rounded-[10px] border border-[#CCD3DE] dark:border-slate-700 transition self-start sm:self-auto cursor-pointer"
          >
            {showArchived ? 'Hide Archived' : 'Show All'}
          </button>
        </div>

        {isMasterLoading ? (
          <div className="p-8 text-center text-xs text-[#637083] dark:text-slate-500 animate-pulse">
            Loading master habit list...
          </div>
        ) : (
          <div className="divide-y divide-[#CCD3DE]/80 dark:divide-slate-800/60">
            {filteredMaster.map((t) => (
              <div
                key={t.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#E3E7ED]/40 dark:hover:bg-slate-800/30 transition"
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-bold text-[#111923] dark:text-[#F3F7FC]">
                      {t.title}
                    </p>
                    {!t.isActive && (
                      <span className="text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-400 px-2 py-0.5 rounded border border-amber-500/30">
                        Archived
                      </span>
                    )}
                    <span className="text-[10px] font-semibold bg-[#E3E7ED] dark:bg-slate-800 text-[#435269] dark:text-slate-300 px-2.5 py-0.5 rounded-full border border-[#CCD3DE] dark:border-slate-700">
                      {formatSchedule(t.frequency, t.daysOfWeek)}
                    </span>
                  </div>
                  <p className="text-xs text-[#637083] dark:text-slate-400 mt-1 font-medium">
                    Category: {t.category || 'General'} • Sort Priority: {t.sortOrder}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {/* Edit button */}
                  <button
                    type="button"
                    onClick={() => openEditModal(t)}
                    title="Edit habit settings"
                    className="p-2 text-[#435269] hover:text-[#111923] dark:text-slate-400 dark:hover:text-teal-400 bg-[#E3E7ED] dark:bg-slate-800 hover:bg-[#D5DDE6] dark:hover:bg-slate-700 rounded-[9px] text-xs transition cursor-pointer border border-[#CCD3DE] dark:border-slate-700"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>

                  {/* Soft-Archive / Restore */}
                  <button
                    type="button"
                    onClick={() => archiveMutation.mutate(t.id)}
                    title={t.isActive ? 'Soft-archive habit' : 'Restore habit'}
                    className={`p-2 rounded-[9px] text-xs transition cursor-pointer border ${
                      t.isActive
                        ? 'text-[#435269] hover:text-amber-700 dark:text-slate-400 dark:hover:text-amber-400 bg-[#E3E7ED] dark:bg-slate-800 hover:bg-amber-500/10 border-[#CCD3DE] dark:border-slate-700'
                        : 'text-[#006C60] dark:text-teal-400 bg-[#CDEFE4] dark:bg-teal-500/10 border-[#00B98B]/30'
                    }`}
                  >
                    {t.isActive ? (
                      <Archive className="h-3.5 w-3.5" />
                    ) : (
                      <ArchiveRestore className="h-3.5 w-3.5" />
                    )}
                  </button>

                  {/* Delete button */}
                  <button
                    type="button"
                    onClick={() => handleDelete(t)}
                    title="Permanently delete habit"
                    className="p-2 text-[#435269] hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 bg-[#E3E7ED] dark:bg-slate-800 hover:bg-rose-500/10 rounded-[9px] text-xs transition cursor-pointer border border-[#CCD3DE] dark:border-slate-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
        </>
      )}

      {/* =========================================================================
          5. ADD / EDIT HABIT MODAL
          ========================================================================= */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 rounded-[20px] w-full max-w-lg p-6 sm:p-7 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base sm:text-lg font-bold text-[#111923] dark:text-[#F3F7FC] flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#00B98B] dark:text-teal-400" />
                <span>{editingTarget ? 'Edit Habit Commitment' : 'Add Minimal Target Habit'}</span>
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="p-1.5 text-[#435269] hover:text-[#111923] dark:text-slate-400 dark:hover:text-slate-200 rounded-lg cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 flex items-center gap-2 p-3 bg-rose-500/10 border border-rose-500/30 rounded-[11px] text-xs font-semibold text-rose-600 dark:text-rose-400">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Title */}
              <div>
                <label className="block text-xs font-semibold text-[#111923] dark:text-slate-300 mb-1">
                  Target / Commitment Title <span className="text-[#00B98B]">*</span>
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Walk 30 mins, Code 1 hr, Read 15 pages"
                  className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-[11px] py-2.5 px-3 text-sm text-[#111923] dark:text-slate-100 placeholder-[#637083] dark:placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-[#245C73]"
                />
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-semibold text-[#111923] dark:text-slate-300 mb-1">
                  Category (Optional)
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="e.g. HEALTH, CODING, LEARNING"
                  className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-[11px] py-2 px-3 text-xs text-[#111923] dark:text-slate-100 placeholder-[#637083] dark:placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-[#245C73]"
                />
              </div>

              {/* Repeat Frequency Selector */}
              <div>
                <label className="block text-xs font-semibold text-[#111923] dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-[#00B98B] dark:text-teal-400" />
                  <span>Repeat Schedule / Frequency</span>
                </label>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setFrequency('DAILY')}
                    className={`py-2 px-3 rounded-[11px] border text-xs font-bold transition text-center cursor-pointer ${
                      frequency === 'DAILY'
                        ? 'bg-[#00B98B] text-[#071C17] border-[#00B98B] shadow-sm'
                        : 'bg-[#E3E7ED] dark:bg-slate-950 border-[#CCD3DE] dark:border-slate-800 text-[#435269] dark:text-slate-400 hover:border-[#B6C0CD]'
                    }`}
                  >
                    Daily (Every day)
                  </button>

                  <button
                    type="button"
                    onClick={() => setFrequency('SPECIFIC_DAYS')}
                    className={`py-2 px-3 rounded-[11px] border text-xs font-bold transition text-center cursor-pointer ${
                      frequency === 'SPECIFIC_DAYS'
                        ? 'bg-[#00B98B] text-[#071C17] border-[#00B98B] shadow-sm'
                        : 'bg-[#E3E7ED] dark:bg-slate-950 border-[#CCD3DE] dark:border-slate-800 text-[#435269] dark:text-slate-400 hover:border-[#B6C0CD]'
                    }`}
                  >
                    Days of Week
                  </button>

                  <button
                    type="button"
                    onClick={() => setFrequency('ONCE')}
                    className={`py-2 px-3 rounded-[11px] border text-xs font-bold transition text-center cursor-pointer ${
                      frequency === 'ONCE'
                        ? 'bg-[#00B98B] text-[#071C17] border-[#00B98B] shadow-sm'
                        : 'bg-[#E3E7ED] dark:bg-slate-950 border-[#CCD3DE] dark:border-slate-800 text-[#435269] dark:text-slate-400 hover:border-[#B6C0CD]'
                    }`}
                  >
                    Today Only
                  </button>
                </div>
              </div>

              {/* Days of Week Selector (Visible when SPECIFIC_DAYS is selected) */}
              {frequency === 'SPECIFIC_DAYS' && (
                <div className="p-3.5 bg-[#E3E7ED] dark:bg-slate-950/80 rounded-[14px] border border-[#CCD3DE] dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#111923] dark:text-slate-300">
                      Select active days of week:
                    </p>
                    {/* Quick Presets */}
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => selectPreset('WEEKDAYS')}
                        className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#D5DDE6] dark:bg-slate-800 hover:bg-[#CCD3DE] dark:hover:bg-slate-700 text-[#111923] dark:text-slate-300 cursor-pointer"
                      >
                        Mon–Fri
                      </button>
                      <button
                        type="button"
                        onClick={() => selectPreset('WEEKENDS')}
                        className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#D5DDE6] dark:bg-slate-800 hover:bg-[#CCD3DE] dark:hover:bg-slate-700 text-[#111923] dark:text-slate-300 cursor-pointer"
                      >
                        Sat–Sun
                      </button>
                      <button
                        type="button"
                        onClick={() => selectPreset('ALL')}
                        className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#D5DDE6] dark:bg-slate-800 hover:bg-[#CCD3DE] dark:hover:bg-slate-700 text-[#111923] dark:text-slate-300 cursor-pointer"
                      >
                        All 7
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-7 gap-1.5">
                    {DAYS_OF_WEEK.map((day) => {
                      const isSelected = selectedDays.includes(day.key);
                      return (
                        <button
                          key={day.key}
                          type="button"
                          onClick={() => toggleDay(day.key)}
                          className={`py-2 rounded-[10px] text-xs font-bold transition flex flex-col items-center justify-center border cursor-pointer ${
                            isSelected
                              ? 'bg-[#00B98B] text-[#071C17] border-[#00B98B] shadow-sm'
                              : 'bg-white/80 dark:bg-slate-900 text-[#435269] dark:text-slate-400 border-[#CCD3DE] dark:border-slate-800 hover:border-[#B6C0CD]'
                          }`}
                        >
                          <span>{day.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-[#637083] dark:text-slate-500 text-center font-medium">
                    This task will only appear on selected days — no need to add or delete it manually!
                  </p>
                </div>
              )}

              {/* Display Order */}
              <div>
                <label className="block text-xs font-semibold text-[#111923] dark:text-slate-300 mb-1">
                  Display Order
                </label>
                <input
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  placeholder="0"
                  className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-[11px] py-2 px-3 text-xs text-[#111923] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#245C73]"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="w-1/3 bg-[#E3E7ED] hover:bg-[#D5DDE6] dark:bg-slate-800 dark:hover:bg-slate-700 text-[#111923] dark:text-slate-300 font-semibold py-2.5 rounded-[11px] text-xs transition cursor-pointer border border-[#CCD3DE] dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="w-2/3 bg-[#00B98B] hover:bg-[#059669] text-[#071C17] font-bold py-2.5 rounded-[11px] text-sm transition shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {createMutation.isPending || updateMutation.isPending
                    ? 'Saving...'
                    : editingTarget
                    ? 'Save Changes'
                    : 'Add Habit Commitment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
