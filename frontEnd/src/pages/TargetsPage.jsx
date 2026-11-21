import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
  Edit2,
  Trash2,
  Sparkles,
} from 'lucide-react';
import apiClient from '../api/apiClient';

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
  const filteredMaster = (masterTargets || []).filter((t) => showArchived || t.isActive);

  return (
    <div className="space-y-6">
      {/* Top Header & Quick Add */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/80 p-5 rounded-2xl border border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-teal-400 mb-1">
            <CheckSquare className="h-5 w-5" />
            <h1 className="text-xl font-bold text-slate-100">Daily Minimal Targets</h1>
          </div>
          <p className="text-xs text-slate-400">
            Define daily or weekly habits with automatic scheduling • 1-tap check-off
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="flex items-center gap-1.5 bg-teal-500 hover:bg-teal-400 text-slate-950 font-semibold px-4 py-2 rounded-xl text-xs transition shadow-lg shadow-teal-500/20"
        >
          <Plus className="h-4 w-4" />
          <span>+ Add Habit</span>
        </button>
      </div>

      {/* Streak Stat Badges */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium">Current Streak</p>
            <p className="text-xl font-bold text-slate-100 mt-0.5">
              {currentStreak} {currentStreak === 1 ? 'Day' : 'Days'}
            </p>
          </div>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <Award className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium">Best Streak (90d)</p>
            <p className="text-xl font-bold text-slate-100 mt-0.5">
              {bestStreak} {bestStreak === 1 ? 'Day' : 'Days'}
            </p>
          </div>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl">
          <div className="flex justify-between items-center text-xs text-slate-400 mb-1">
            <span>Today's Score</span>
            <span className="font-semibold text-slate-200">
              {todayData?.completedCount || 0} / {todayData?.totalCount || 0} ({todayData?.scorePct || 0}%)
            </span>
          </div>
          <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden mt-2">
            <div
              className="h-full bg-teal-400 transition-all duration-500"
              style={{ width: `${todayData?.scorePct || 0}%` }}
            />
          </div>
        </div>
      </div>

      {/* Today's 1-Tap Habit Checklist */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-200">
              Today's Scheduled Commitments ({todayData?.items?.length || 0})
            </h2>
            <span className="text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full">
              Auto-scheduled for today
            </span>
          </div>
        </div>

        {isTodayLoading ? (
          <div className="p-6 text-center text-xs text-slate-500 animate-pulse">
            Loading daily habits...
          </div>
        ) : !todayData?.items?.length ? (
          <div className="p-8 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
            No habits scheduled for today. Relax, or click "+ Add Habit" above to create commitments for today!
          </div>
        ) : (
          <div className="space-y-2">
            {todayData.items.map((item) => (
              <div
                key={item.id}
                onClick={() => toggleMutation.mutate(item.id)}
                className={`p-3.5 rounded-xl border flex items-center justify-between cursor-pointer transition select-none ${
                  item.completed
                    ? 'bg-teal-500/10 border-teal-500/40 text-slate-200'
                    : 'bg-slate-950 border-slate-800 hover:border-slate-700 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`h-6 w-6 rounded-lg flex items-center justify-center border transition ${
                      item.completed
                        ? 'bg-teal-500 border-teal-400 text-slate-950 font-bold'
                        : 'border-slate-700 bg-slate-900'
                    }`}
                  >
                    {item.completed && <Check className="h-4 w-4 stroke-[3]" />}
                  </div>
                  <div>
                    <p
                      className={`text-sm font-medium transition ${
                        item.completed ? 'line-through text-slate-400' : 'text-slate-100'
                      }`}
                    >
                      {item.title}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      {item.category && (
                        <span className="text-[10px] text-slate-500">
                          {item.category}
                        </span>
                      )}
                      <span className="text-[10px] text-teal-400/80 bg-teal-500/10 px-1.5 py-0.2 rounded">
                        {item.frequency === 'SPECIFIC_DAYS'
                          ? formatSchedule(item.frequency, item.daysOfWeek)
                          : item.frequency === 'ONCE'
                          ? 'Today Only'
                          : 'Daily'}
                      </span>
                    </div>
                  </div>
                </div>

                <span
                  className={`text-xs font-semibold px-2.5 py-1 rounded-md text-[10px] transition ${
                    item.completed
                      ? 'bg-teal-500/20 text-teal-300'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {item.completed ? 'Completed' : 'Tap to Complete'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Master Habit Manager (Edit / Soft-Archive / Delete) */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-200">Master Habit Definitions</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Configure repeat schedules (Daily or Mon–Sun). Soft-archiving retires without losing history.
            </p>
          </div>
          <button
            onClick={() => setShowArchived(!showArchived)}
            className="text-xs text-slate-400 hover:text-slate-200 px-3 py-1 rounded-lg border border-slate-800"
          >
            {showArchived ? 'Hide Archived' : 'Show All'}
          </button>
        </div>

        {isMasterLoading ? (
          <div className="p-6 text-center text-xs text-slate-500">Loading master list...</div>
        ) : (
          <div className="divide-y divide-slate-800/60">
            {filteredMaster.map((t) => (
              <div key={t.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium text-slate-200">{t.title}</p>
                    {!t.isActive && (
                      <span className="text-[10px] bg-amber-500/10 text-amber-400 px-1.5 py-0.5 rounded border border-amber-500/30">
                        Archived
                      </span>
                    )}
                    <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded-full border border-slate-700">
                      {formatSchedule(t.frequency, t.daysOfWeek)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Category: {t.category || 'General'} • Sort: {t.sortOrder}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {/* Edit button */}
                  <button
                    onClick={() => openEditModal(t)}
                    title="Edit habit settings"
                    className="p-1.5 text-slate-400 hover:text-teal-400 hover:bg-slate-800 rounded-lg text-xs transition"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>

                  {/* Soft-Archive / Restore */}
                  <button
                    onClick={() => archiveMutation.mutate(t.id)}
                    title={t.isActive ? 'Soft-archive habit' : 'Restore habit'}
                    className={`p-1.5 rounded-lg text-xs transition ${
                      t.isActive
                        ? 'text-slate-400 hover:text-amber-400 hover:bg-amber-500/10'
                        : 'text-teal-400 hover:bg-teal-500/10'
                    }`}
                  >
                    {t.isActive ? (
                      <Archive className="h-4 w-4" />
                    ) : (
                      <ArchiveRestore className="h-4 w-4" />
                    )}
                  </button>

                  {/* Delete button */}
                  <button
                    onClick={() => handleDelete(t)}
                    title="Permanently delete habit"
                    className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg text-xs transition"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Habit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-teal-400" />
                {editingTarget ? 'Edit Habit Commitment' : 'Add Minimal Target Habit'}
              </h3>
              <button
                onClick={closeModal}
                className="p-1 text-slate-400 hover:text-slate-200 rounded-lg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 flex items-center gap-2 p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-400">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Title */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Target / Commitment Title <span className="text-teal-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Walk 30 mins, Code 1 hr, Read 15 pages"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-teal-500"
                />
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Category (Optional)
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="e.g. HEALTH, CODING, LEARNING"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-teal-500"
                />
              </div>

              {/* Repeat Frequency Selector */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-teal-400" />
                  <span>Repeat Schedule / Frequency</span>
                </label>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setFrequency('DAILY')}
                    className={`py-2 px-3 rounded-xl border text-xs font-medium transition text-center ${
                      frequency === 'DAILY'
                        ? 'bg-teal-500/15 border-teal-500/60 text-teal-300 font-semibold shadow-sm'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    Daily (Every day)
                  </button>

                  <button
                    type="button"
                    onClick={() => setFrequency('SPECIFIC_DAYS')}
                    className={`py-2 px-3 rounded-xl border text-xs font-medium transition text-center ${
                      frequency === 'SPECIFIC_DAYS'
                        ? 'bg-teal-500/15 border-teal-500/60 text-teal-300 font-semibold shadow-sm'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    Days of Week
                  </button>

                  <button
                    type="button"
                    onClick={() => setFrequency('ONCE')}
                    className={`py-2 px-3 rounded-xl border text-xs font-medium transition text-center ${
                      frequency === 'ONCE'
                        ? 'bg-teal-500/15 border-teal-500/60 text-teal-300 font-semibold shadow-sm'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    Today Only
                  </button>
                </div>
              </div>

              {/* Days of Week Selector (Visible when SPECIFIC_DAYS is selected) */}
              {frequency === 'SPECIFIC_DAYS' && (
                <div className="p-3.5 bg-slate-950/80 rounded-xl border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-300">
                      Select active days of week:
                    </p>
                    {/* Quick Presets */}
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => selectPreset('WEEKDAYS')}
                        className="text-[10px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                      >
                        Mon–Fri
                      </button>
                      <button
                        type="button"
                        onClick={() => selectPreset('WEEKENDS')}
                        className="text-[10px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                      >
                        Sat–Sun
                      </button>
                      <button
                        type="button"
                        onClick={() => selectPreset('ALL')}
                        className="text-[10px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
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
                          className={`py-2 rounded-xl text-xs font-bold transition flex flex-col items-center justify-center border ${
                            isSelected
                              ? 'bg-teal-500 text-slate-950 border-teal-400 shadow-md shadow-teal-500/20'
                              : 'bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <span>{day.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-500 text-center">
                    This task will only appear on selected days — no need to add or delete it manually!
                  </p>
                </div>
              )}

              {/* Display Order */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Display Order
                </label>
                <input
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  placeholder="0"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-xs text-slate-100 focus:outline-none focus:border-teal-500"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="w-1/3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold py-2.5 rounded-xl text-xs transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="w-2/3 bg-gradient-to-r from-teal-500 to-emerald-400 hover:from-teal-400 hover:to-emerald-300 text-slate-950 font-bold py-2.5 rounded-xl text-sm transition shadow-lg shadow-teal-500/20 disabled:opacity-50"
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
