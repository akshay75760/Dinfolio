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

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/80 p-5 rounded-2xl border border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-indigo-400 mb-1">
            <BookOpen className="h-5 w-5" />
            <h1 className="text-xl font-bold text-slate-100">Weekly Tech & Reading</h1>
          </div>
          <p className="text-xs text-slate-400">
            Anchored to ISO Monday • Track technical modules & books with +1 increment
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-1.5 bg-indigo-500 hover:bg-indigo-400 text-slate-950 font-semibold px-4 py-2 rounded-xl text-xs transition shadow-lg shadow-indigo-500/20"
        >
          <Plus className="h-4 w-4" />
          <span>+ Add Topic / Book</span>
        </button>
      </div>

      {/* Week Navigator & Coverage Bar */}
      <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrevWeek}
            className="p-1.5 rounded-lg border border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-slate-200"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <span className="text-xs font-semibold text-slate-200 px-2">
            Week of {currentWeekMonday}
          </span>

          <button
            onClick={handleNextWeek}
            className="p-1.5 rounded-lg border border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-slate-200"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <button
            onClick={handleThisWeek}
            className="text-[11px] bg-slate-800 hover:bg-slate-700 text-slate-300 px-2.5 py-1 rounded-lg ml-1 font-medium"
          >
            This Week
          </button>
        </div>

        <div className="w-full sm:w-64">
          <div className="flex justify-between items-center text-xs text-slate-400 mb-1">
            <span>Weekly Coverage</span>
            <span className="font-semibold text-indigo-400">{coveragePct.toFixed(1)}%</span>
          </div>
          <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-500 transition-all duration-500"
              style={{ width: `${Math.min(coveragePct, 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Learning Items Grid */}
      {isLoading ? (
        <div className="p-12 text-center text-xs text-slate-500 animate-pulse">
          Loading learning goals...
        </div>
      ) : !data?.items?.length ? (
        <div className="p-12 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-2xl bg-slate-900/40">
          No learning items scheduled for this week. Click "+ Add Topic / Book" above to set weekly targets!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.items.map((item) => (
            <div
              key={item.id}
              className={`p-5 rounded-2xl border transition flex flex-col justify-between ${
                item.status === 'DONE'
                  ? 'bg-indigo-950/20 border-indigo-500/30'
                  : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 px-2 py-0.5 rounded-md font-semibold">
                      {item.itemType}
                    </span>
                    {item.status === 'DONE' && (
                      <span className="text-[10px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-md font-semibold flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" /> Done
                      </span>
                    )}
                  </div>

                  <button
                    onClick={() => deleteMutation.mutate(item.id)}
                    className="p-1 text-slate-500 hover:text-rose-400 rounded-lg transition"
                    title="Delete item"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <h3 className="text-base font-bold text-slate-100 mt-2">{item.title}</h3>
                {item.notes && <p className="text-xs text-slate-400 mt-1">{item.notes}</p>}
              </div>

              <div className="mt-5 pt-3 border-t border-slate-800/80">
                <div className="flex items-center justify-between text-xs text-slate-300 mb-1.5">
                  <span>
                    <strong className="text-slate-100 font-bold">{item.completedUnits}</strong> /{' '}
                    {item.targetUnits} {item.unitLabel}
                  </span>
                  <span className="text-xs font-semibold text-indigo-400">
                    {item.progressPct}%
                  </span>
                </div>

                <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden mb-3">
                  <div
                    className={`h-full transition-all duration-300 ${
                      item.status === 'DONE' ? 'bg-emerald-400' : 'bg-indigo-500'
                    }`}
                    style={{ width: `${Math.min(item.progressPct, 100)}%` }}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => progressMutation.mutate({ id: item.id, delta: 1 })}
                    className="flex-1 py-1.5 bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-500/40 text-indigo-200 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>+1 {item.unitLabel.slice(0, -1)}</span>
                  </button>

                  {item.completedUnits > 0 && (
                    <button
                      onClick={() => progressMutation.mutate({ id: item.id, delta: -1 })}
                      className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-400 rounded-xl text-xs font-semibold transition"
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

      {/* Add Topic Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-100">Add Weekly Study Topic / Book</h3>
              <button
                onClick={() => setIsModalOpen(false)}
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

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Title</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Designing Data-Intensive Applications"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Item Type</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {ITEM_TYPES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setItemType(type)}
                      className={`py-1.5 text-[11px] font-semibold rounded-lg border transition ${
                        itemType === type
                          ? 'bg-indigo-500 text-slate-950 border-indigo-400'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:bg-slate-800'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Target Units</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={targetUnits}
                    onChange={(e) => setTargetUnits(e.target.value)}
                    placeholder="e.g. 50"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Unit Label</label>
                  <input
                    type="text"
                    required
                    value={unitLabel}
                    onChange={(e) => setUnitLabel(e.target.value)}
                    placeholder="pages, chapters..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Notes (Optional)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Focus on Chapter 3 & 4 Replication"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <button
                type="submit"
                disabled={createMutation.isPending}
                className="w-full mt-2 bg-gradient-to-r from-indigo-500 to-purple-400 hover:from-indigo-400 hover:to-purple-300 text-slate-950 font-bold py-2.5 rounded-xl text-sm transition shadow-lg shadow-indigo-500/20 disabled:opacity-50"
              >
                {createMutation.isPending ? 'Saving...' : 'Add Weekly Target'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
