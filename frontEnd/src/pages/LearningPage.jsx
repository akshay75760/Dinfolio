import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  Plus,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Trash2,
  X,
  AlertCircle,
  Clock,
  Sparkles,
  Award,
  Layers,
} from 'lucide-react';
import apiClient from '../api/apiClient';

const ITEM_TYPES = ['BOOK', 'TECH', 'COURSE', 'ARTICLE'];
const COMMON_UNITS = ['pages', 'chapters', 'modules', 'hours'];

export default function LearningPage() {
  const queryClient = useQueryClient();

  // Compute ISO Monday of current week
  const getInitialMonday = () => {
    const d = new Date();
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Adjust for Sunday
    const monday = new Date(d.setDate(diff));
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(monday);
  };

  const [currentWeekMonday, setCurrentWeekMonday] = useState(getInitialMonday);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [itemType, setItemType] = useState('TECH');
  const [unitLabel, setUnitLabel] = useState('chapters');
  const [targetUnits, setTargetUnits] = useState('5');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  // Fetch Weekly Learning Items
  const { data, isLoading } = useQuery({
    queryKey: ['learning', currentWeekMonday],
    queryFn: async () => {
      const res = await apiClient.get('/api/v1/learning', {
        params: { weekStart: currentWeekMonday },
      });
      return res.data;
    },
  });

  // Week Navigator Handlers
  const handlePrevWeek = () => {
    const d = new Date(currentWeekMonday);
    d.setDate(d.getDate() - 7);
    setCurrentWeekMonday(d.toISOString().substring(0, 10));
  };

  const handleNextWeek = () => {
    const d = new Date(currentWeekMonday);
    d.setDate(d.getDate() + 7);
    setCurrentWeekMonday(d.toISOString().substring(0, 10));
  };

  const handleThisWeek = () => {
    setCurrentWeekMonday(getInitialMonday());
  };

  // Add Item Mutation
  const createMutation = useMutation({
    mutationFn: async (payload) => {
      return apiClient.post('/api/v1/learning', payload);
    },
    onSuccess: () => {
      setTitle('');
      setNotes('');
      setIsModalOpen(false);
      setFormError('');
      queryClient.invalidateQueries({ queryKey: ['learning'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      setFormError(err.response?.data?.detail || 'Failed to add learning item');
    },
  });

  // Increment +1 Unit Mutation with Optimistic UI
  const progressMutation = useMutation({
    mutationFn: async ({ id, delta }) => {
      return apiClient.patch(`/api/v1/learning/${id}/progress`, { delta });
    },
    onMutate: async ({ id, delta }) => {
      await queryClient.cancelQueries({ queryKey: ['learning', currentWeekMonday] });
      const prevData = queryClient.getQueryData(['learning', currentWeekMonday]);

      if (prevData) {
        const updated = prevData.items.map((item) => {
          if (item.id === id) {
            const newCompleted = Math.max(0, item.completedUnits + delta);
            const isDone = newCompleted >= item.targetUnits;
            return {
              ...item,
              completedUnits: newCompleted,
              progressPct: Math.min(100, Math.round((newCompleted / item.targetUnits) * 1000) / 10),
              status: isDone ? 'DONE' : 'IN_PROGRESS',
            };
          }
          return item;
        });

        queryClient.setQueryData(['learning', currentWeekMonday], {
          ...prevData,
          items: updated,
        });
      }
      return { prevData };
    },
    onError: (err, variables, context) => {
      if (context?.prevData) {
        queryClient.setQueryData(['learning', currentWeekMonday], context.prevData);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['learning'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      return apiClient.delete(`/api/v1/learning/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['learning'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    setFormError('');
    if (!title.trim()) {
      setFormError('Please enter a title');
      return;
    }
    const units = parseInt(targetUnits, 10);
    if (!units || units <= 0) {
      setFormError('Target units must be greater than zero');
      return;
    }

    createMutation.mutate({
      weekStartDate: currentWeekMonday,
      title: title.trim(),
      itemType,
      unitLabel: unitLabel.trim(),
      targetUnits: units,
      notes: notes.trim(),
    });
  };

  const coveragePct = data?.overallCoveragePct || 0;
  const items = data?.items || [];
  const totalGoals = items.length;
  const completedGoals = items.filter((i) => i.status === 'DONE').length;
  const totalUnitsDone = items.reduce((acc, i) => acc + (i.completedUnits || 0), 0);
  const totalUnitsTarget = items.reduce((acc, i) => acc + (i.targetUnits || 0), 0);

  return (
    <div className="space-y-6">
      {/* =========================================================================
          1. UNIFIED HEADER WITH WEEK SWITCHER & ACTION
          ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 sm:p-7 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none transition-all">
        <div>
          <div className="flex items-center gap-2.5 mb-1.5">
            <div className="w-8 h-8 rounded-lg bg-[#F2E8DC] dark:bg-amber-500/15 flex items-center justify-center">
              <BookOpen className="h-4 w-4 text-[#885D2E] dark:text-amber-400" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111923] dark:text-[#F3F7FC]">
              Learning Tracker
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#435269] dark:text-[#91A8BF] font-medium">
            Anchored to ISO Monday • Track technical modules & books with +1 increment
          </p>
        </div>

        {/* Primary CTA: Emerald + Add Topic */}
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="bg-[#00B98B] hover:bg-[#059669] text-[#071C17] font-bold text-xs sm:text-sm px-4 py-2.5 rounded-[11px] shadow-sm transition active:scale-[0.99] flex items-center gap-2 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="h-4 w-4 shrink-0 text-[#071C17]" />
          <span>+ Add Topic / Book</span>
        </button>
      </div>

      {/* =========================================================================
          2. FOUR SUMMARY KPI CARDS
          ========================================================================= */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Active Goals */}
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none flex flex-col justify-between">
          <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
            Active Weekly Goals
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111923] dark:text-[#F3F7FC] tabular-nums">
              {totalGoals}
            </span>
            <span className="text-xs font-semibold text-[#637083] dark:text-slate-400">
              items
            </span>
          </div>
          <p className="text-[11px] text-[#637083] dark:text-slate-400 mt-3 font-medium">
            Week of {currentWeekMonday}
          </p>
        </div>

        {/* Card 2: Completed Goals */}
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none flex flex-col justify-between">
          <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
            Completed Goals
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111923] dark:text-[#F3F7FC] tabular-nums">
              {completedGoals}
            </span>
            <span className="text-xs font-semibold text-[#637083] dark:text-slate-400">
              / {totalGoals} done
            </span>
          </div>
          <p className="text-[11px] text-[#637083] dark:text-slate-400 mt-3 font-medium">
            {completedGoals === totalGoals && totalGoals > 0
              ? '🎉 All weekly items done!'
              : `${totalGoals - completedGoals} items remaining`}
          </p>
        </div>

        {/* Card 3: Total Units Progress */}
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none flex flex-col justify-between">
          <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
            Total Units Logged
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111923] dark:text-[#F3F7FC] tabular-nums">
              {totalUnitsDone}
            </span>
            <span className="text-xs font-semibold text-[#637083] dark:text-slate-400">
              / {totalUnitsTarget} units
            </span>
          </div>
          <p className="text-[11px] text-[#637083] dark:text-slate-400 mt-3 font-medium">
            Chapters, pages, or modules
          </p>
        </div>

        {/* Card 4: Overall Coverage % */}
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none flex flex-col justify-between">
          <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
            Weekly Coverage
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111923] dark:text-[#F3F7FC] tabular-nums">
              {coveragePct.toFixed(1)}%
            </span>
          </div>
          <div className="mt-3 w-full bg-[#D5DDE6] dark:bg-slate-800 h-2 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#00B98B] transition-all duration-500 rounded-full"
              style={{ width: `${Math.min(coveragePct, 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* =========================================================================
          3. WEEK NAVIGATOR & COVERAGE BAR
          ========================================================================= */}
      <div className="p-4 sm:p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrevWeek}
            className="p-2 rounded-[10px] border border-[#CCD3DE] dark:border-slate-800 hover:bg-[#E2E9EF] dark:hover:bg-slate-800 text-[#111923] dark:text-slate-200 transition cursor-pointer"
            title="Previous Week"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <span className="text-xs sm:text-sm font-bold text-[#111923] dark:text-[#F3F7FC] px-2">
            Week of {currentWeekMonday}
          </span>

          <button
            type="button"
            onClick={handleNextWeek}
            className="p-2 rounded-[10px] border border-[#CCD3DE] dark:border-slate-800 hover:bg-[#E2E9EF] dark:hover:bg-slate-800 text-[#111923] dark:text-slate-200 transition cursor-pointer"
            title="Next Week"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleThisWeek}
            className="text-xs bg-[#111317] hover:bg-[#282D34] text-white dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 px-3 py-1.5 rounded-[9px] font-semibold transition ml-1 cursor-pointer"
          >
            This Week
          </button>
        </div>

        <div className="w-full sm:w-72">
          <div className="flex justify-between items-center text-xs text-[#435269] dark:text-slate-400 mb-1.5 font-semibold">
            <span>Overall Weekly Coverage</span>
            <span className="font-extrabold text-[#006C60] dark:text-teal-300">
              {coveragePct.toFixed(1)}%
            </span>
          </div>
          <div className="w-full bg-[#D5DDE6] dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#00B98B] transition-all duration-500 rounded-full"
              style={{ width: `${Math.min(coveragePct, 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* =========================================================================
          4. LEARNING ITEMS GRID (2-COLUMN)
          ========================================================================= */}
      {isLoading ? (
        <div className="p-12 text-center text-xs text-[#637083] dark:text-slate-500 animate-pulse">
          Loading learning goals...
        </div>
      ) : !items.length ? (
        <div className="p-12 text-center rounded-[20px] border border-dashed border-[#CCD3DE] dark:border-slate-800 bg-[#EFF1F5]/60 dark:bg-slate-900/40">
          <BookOpen className="h-8 w-8 text-[#637083] dark:text-slate-500 mx-auto mb-2 opacity-60" />
          <p className="text-sm font-bold text-[#111923] dark:text-slate-300">
            No learning items scheduled for this week
          </p>
          <p className="text-xs text-[#435269] dark:text-slate-400 mt-1 max-w-sm mx-auto">
            Click "+ Add Topic / Book" above to set weekly reading or technical learning goals.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item) => (
            <div
              key={item.id}
              className={`p-5 sm:p-6 rounded-[20px] border transition-all flex flex-col justify-between shadow-[0_4px_18px_rgba(37,46,62,0.035)] dark:shadow-none ${
                item.status === 'DONE'
                  ? 'bg-[#EFF1F5] dark:bg-indigo-950/20 border-[#00B98B]/40 dark:border-indigo-500/30'
                  : 'bg-[#EFF1F5] dark:bg-slate-900 border-[#CCD3DE] dark:border-slate-800 hover:border-[#B6C0CD] dark:hover:border-slate-700'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] bg-[#F0E5D8] dark:bg-amber-500/15 text-[#885D2E] dark:text-amber-300 border border-[#E0D0BE] dark:border-amber-500/30 px-2.5 py-0.5 rounded-md font-bold">
                      {item.itemType}
                    </span>
                    {item.status === 'DONE' && (
                      <span className="text-[10px] bg-[#DCEBE6] dark:bg-emerald-500/15 text-[#006C60] dark:text-emerald-300 border border-[#00B98B]/30 dark:border-emerald-500/30 px-2.5 py-0.5 rounded-md font-bold flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" /> Done
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(item.id)}
                    className="p-1.5 text-[#637083] hover:text-rose-600 dark:text-slate-500 dark:hover:text-rose-400 rounded-lg transition cursor-pointer"
                    title="Delete item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <h3 className="text-base font-bold text-[#111923] dark:text-[#F3F7FC] mt-2.5">
                  {item.title}
                </h3>
                {item.notes && (
                  <p className="text-xs text-[#435269] dark:text-slate-400 mt-1 font-medium">
                    {item.notes}
                  </p>
                )}
              </div>

              <div className="mt-5 pt-3.5 border-t border-[#CCD3DE]/80 dark:border-slate-800/80">
                <div className="flex items-center justify-between text-xs text-[#435269] dark:text-slate-300 mb-1.5 font-semibold">
                  <span>
                    <strong className="text-[#111923] dark:text-[#F3F7FC] font-extrabold">
                      {item.completedUnits}
                    </strong>{' '}
                    / {item.targetUnits} {item.unitLabel}
                  </span>
                  <span className="font-extrabold text-[#006C60] dark:text-teal-300">
                    {item.progressPct}%
                  </span>
                </div>

                <div className="w-full bg-[#D5DDE6] dark:bg-slate-800 h-2 rounded-full overflow-hidden mb-3.5">
                  <div
                    className={`h-full transition-all duration-300 rounded-full ${
                      item.status === 'DONE' ? 'bg-[#00B98B]' : 'bg-[#008F7B] dark:bg-indigo-500'
                    }`}
                    style={{ width: `${Math.min(item.progressPct, 100)}%` }}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => progressMutation.mutate({ id: item.id, delta: 1 })}
                    className="flex-1 py-2 bg-[#111317] hover:bg-[#282D34] text-white dark:bg-indigo-600/30 dark:hover:bg-indigo-600/50 dark:border dark:border-indigo-500/40 dark:text-indigo-200 rounded-[11px] text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm active:scale-[0.99]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>+1 {item.unitLabel.slice(0, -1)}</span>
                  </button>

                  {item.completedUnits > 0 && (
                    <button
                      type="button"
                      onClick={() => progressMutation.mutate({ id: item.id, delta: -1 })}
                      className="px-3 py-2 bg-[#E3E7ED] hover:bg-[#D5DDE6] dark:bg-slate-800 dark:hover:bg-slate-700 border border-[#CCD3DE] dark:border-slate-700 text-[#435269] dark:text-slate-400 rounded-[11px] text-xs font-bold transition cursor-pointer"
                      title="Undo -1"
                    >
                      -1
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* =========================================================================
          5. ADD TOPIC / BOOK MODAL
          ========================================================================= */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 rounded-[20px] w-full max-w-md p-6 sm:p-7 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base sm:text-lg font-bold text-[#111923] dark:text-[#F3F7FC]">
                Add Weekly Study Topic / Book
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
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

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#111923] dark:text-slate-300 mb-1">
                  Title <span className="text-[#00B98B]">*</span>
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Designing Data-Intensive Applications"
                  className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-[11px] py-2.5 px-3 text-sm text-[#111923] dark:text-slate-100 placeholder-[#637083] dark:placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-[#245C73]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#111923] dark:text-slate-300 mb-1.5">
                  Item Type
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {ITEM_TYPES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setItemType(type)}
                      className={`py-2 text-xs font-bold rounded-[10px] border transition cursor-pointer ${
                        itemType === type
                          ? 'bg-[#00B98B] text-[#071C17] border-[#00B98B] shadow-sm'
                          : 'bg-[#E3E7ED] dark:bg-slate-950 text-[#435269] dark:text-slate-400 border-[#CCD3DE] dark:border-slate-800 hover:border-[#B6C0CD]'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#111923] dark:text-slate-300 mb-1">
                    Target Units <span className="text-[#00B98B]">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={targetUnits}
                    onChange={(e) => setTargetUnits(e.target.value)}
                    placeholder="e.g. 50"
                    className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-[11px] py-2 px-3 text-xs text-[#111923] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#245C73]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#111923] dark:text-slate-300 mb-1">
                    Unit Label <span className="text-[#00B98B]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={unitLabel}
                    onChange={(e) => setUnitLabel(e.target.value)}
                    placeholder="pages, chapters..."
                    className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-[11px] py-2 px-3 text-xs text-[#111923] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#245C73]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#111923] dark:text-slate-300 mb-1">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Focus on Chapter 3 & 4 Replication"
                  className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-[11px] py-2 px-3 text-xs text-[#111923] dark:text-slate-100 placeholder-[#637083] dark:placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-[#245C73]"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="w-1/3 bg-[#E3E7ED] hover:bg-[#D5DDE6] dark:bg-slate-800 dark:hover:bg-slate-700 text-[#111923] dark:text-slate-300 font-semibold py-2.5 rounded-[11px] text-xs transition cursor-pointer border border-[#CCD3DE] dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="w-2/3 bg-[#00B98B] hover:bg-[#059669] text-[#071C17] font-bold py-2.5 rounded-[11px] text-sm transition shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {createMutation.isPending ? 'Saving...' : 'Add Weekly Target'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
