import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Edit2,
  Trash2,
  Clock,
  Check,
  Filter,
} from 'lucide-react';
import apiClient from '../api/apiClient';

const MODULE_META = {
  RECURRING_BILL: {
    label: 'Bills',
    pill: 'bg-amber-500/15 text-amber-800 border-amber-500/35 dark:text-amber-300',
    dot: 'bg-amber-500',
  },
  EMI: {
    label: 'EMIs',
    pill: 'bg-rose-500/15 text-rose-700 border-rose-500/35 dark:text-rose-300',
    dot: 'bg-rose-500',
  },
  DUE: {
    label: 'Dues',
    pill: 'bg-orange-500/15 text-orange-800 border-orange-500/35 dark:text-orange-300',
    dot: 'bg-orange-500',
  },
  HABIT: {
    label: 'Habits',
    pill: 'bg-[#CDEFE4] text-[#006C60] border-[#00B98B]/40 dark:bg-emerald-500/20 dark:text-emerald-300',
    dot: 'bg-[#00B98B]',
  },
  LEARNING: {
    label: 'Learning',
    pill: 'bg-indigo-500/15 text-indigo-700 border-indigo-500/35 dark:text-indigo-300',
    dot: 'bg-indigo-500',
  },
  SAVINGS: {
    label: 'Savings',
    pill: 'bg-teal-500/15 text-teal-800 border-teal-500/35 dark:text-teal-300',
    dot: 'bg-teal-500',
  },
  DAILY_LOG: {
    label: 'Logs',
    pill: 'bg-slate-500/15 text-slate-700 border-slate-500/30 dark:text-slate-300',
    dot: 'bg-slate-500',
  },
  PERSONAL: {
    label: 'Personal',
    pill: 'bg-sky-500/15 text-sky-700 border-sky-500/35 dark:text-sky-300',
    dot: 'bg-sky-500',
  },
};

const ALL_MODULES = Object.keys(MODULE_META);
const PERSONAL_CATEGORIES = ['PERSONAL', 'WORK', 'HEALTH', 'FINANCE', 'REMINDER', 'OTHER'];

function getTodayIstString() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function parseUtcDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatIsoUtc(dt) {
  return dt.toISOString().slice(0, 10);
}

function shiftDays(dateStr, delta) {
  const dt = parseUtcDate(dateStr);
  dt.setUTCDate(dt.getUTCDate() + delta);
  return formatIsoUtc(dt);
}

function shiftMonths(dateStr, delta) {
  const dt = parseUtcDate(dateStr);
  dt.setUTCDate(1);
  dt.setUTCMonth(dt.getUTCMonth() + delta);
  return formatIsoUtc(dt);
}

function getMonday(dateStr) {
  const dt = parseUtcDate(dateStr);
  const dow = dt.getUTCDay();
  const diff = dow === 0 ? -6 : 1 - dow;
  dt.setUTCDate(dt.getUTCDate() + diff);
  return formatIsoUtc(dt);
}

function getMonthGridRange(anchorDate) {
  const dt = parseUtcDate(anchorDate);
  const firstOfMonth = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), 1));
  const lastOfMonth = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0));
  const startGrid = getMonday(formatIsoUtc(firstOfMonth));
  const lastDow = lastOfMonth.getUTCDay();
  const endOffset = lastDow === 0 ? 0 : 7 - lastDow;
  const endGrid = shiftDays(formatIsoUtc(lastOfMonth), endOffset);
  return {
    startDate: startGrid,
    endDate: endGrid,
    activeMonth: dt.getUTCMonth(),
    activeYear: dt.getUTCFullYear(),
  };
}

function formatHumanDate(dateStr) {
  if (!dateStr) return '';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parseUtcDate(dateStr));
}

export default function CalendarPage({ embedded = false, addEventTrigger = 0 }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const todayIst = getTodayIstString();

  const [viewMode, setViewMode] = useState('MONTH'); // 'MONTH' | 'WEEK' | 'DAY'
  const [anchorDate, setAnchorDate] = useState(todayIst);
  const [selectedModules, setSelectedModules] = useState(ALL_MODULES);
  const [selectedEvent, setSelectedEvent] = useState(null);

  // Create / Edit Personal Event Modal
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [editingPersonal, setEditingPersonal] = useState(null);
  const [evTitle, setEvTitle] = useState('');
  const [evDesc, setEvDesc] = useState('');
  const [evStartDate, setEvStartDate] = useState(todayIst);
  const [evStartTime, setEvStartTime] = useState('');
  const [evEndDate, setEvEndDate] = useState(todayIst);
  const [evEndTime, setEvEndTime] = useState('');
  const [evCategory, setEvCategory] = useState('PERSONAL');
  const [evError, setEvError] = useState('');

  const visibleRange = useMemo(() => {
    if (viewMode === 'MONTH') {
      return getMonthGridRange(anchorDate);
    }
    if (viewMode === 'WEEK') {
      const start = getMonday(anchorDate);
      return { startDate: start, endDate: shiftDays(start, 6) };
    }
    return { startDate: anchorDate, endDate: anchorDate };
  }, [viewMode, anchorDate]);

  const typesParam =
    selectedModules.length === ALL_MODULES.length ? undefined : selectedModules.join(',');

  const { data, isLoading } = useQuery({
    queryKey: ['calendar', visibleRange.startDate, visibleRange.endDate, typesParam || 'ALL'],
    queryFn: async () => {
      if (selectedModules.length === 0) {
        return { startDate: visibleRange.startDate, endDate: visibleRange.endDate, events: [] };
      }
      const res = await apiClient.get('/api/v1/calendar', {
        params: {
          startDate: visibleRange.startDate,
          endDate: visibleRange.endDate,
          ...(typesParam ? { types: typesParam } : {}),
        },
      });
      return res.data;
    },
  });

  const invalidateCalendarAndSources = () => {
    queryClient.invalidateQueries({ queryKey: ['calendar'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard', 'today'] });
    queryClient.invalidateQueries({ queryKey: ['expenses'] });
    queryClient.invalidateQueries({ queryKey: ['recurring-bills'] });
    queryClient.invalidateQueries({ queryKey: ['dues'] });
    queryClient.invalidateQueries({ queryKey: ['emis'] });
    queryClient.invalidateQueries({ queryKey: ['targets'] });
    queryClient.invalidateQueries({ queryKey: ['learning'] });
    queryClient.invalidateQueries({ queryKey: ['savings-goals'] });
  };

  const createPersonalMutation = useMutation({
    mutationFn: async (payload) => apiClient.post('/api/v1/calendar/events', payload),
    onSuccess: () => {
      invalidateCalendarAndSources();
      setIsEventModalOpen(false);
    },
    onError: (err) => setEvError(err.response?.data?.detail || 'Failed to create event.'),
  });

  const updatePersonalMutation = useMutation({
    mutationFn: async ({ id, payload }) => apiClient.put(`/api/v1/calendar/events/${id}`, payload),
    onSuccess: () => {
      invalidateCalendarAndSources();
      setIsEventModalOpen(false);
      setSelectedEvent(null);
    },
    onError: (err) => setEvError(err.response?.data?.detail || 'Failed to update event.'),
  });

  const deletePersonalMutation = useMutation({
    mutationFn: async (id) => apiClient.delete(`/api/v1/calendar/events/${id}`),
    onSuccess: () => {
      invalidateCalendarAndSources();
      setSelectedEvent(null);
    },
  });

  // Executes completion via original source module API instead of creating duplicate calendar statuses
  const completeActionMutation = useMutation({
    mutationFn: async (event) => {
      switch (event.actionType) {
        case 'LOG_BILL':
          return apiClient.post(`/api/v1/recurring-bills/${event.sourceId}/log`, null, {
            params: { month: event.actionContext },
          });
        case 'PAY_EMI':
          return apiClient.post(`/api/v1/dues/emis/${event.sourceId}/pay`, null, {
            params: { month: event.actionContext },
          });
        case 'SETTLE_DUE':
          return apiClient.post(`/api/v1/dues/${event.sourceId}/settle`, null, {
            params: event.actionContext ? { paymentMode: event.actionContext } : undefined,
          });
        case 'TOGGLE_HABIT':
          return apiClient.put(`/api/v1/targets/${event.sourceId}/toggle`, null, {
            params: { date: event.actionContext },
          });
        case 'COMPLETE_LEARNING':
          return apiClient.patch(`/api/v1/learning/${event.sourceId}/progress`, {
            completedUnits: Number(event.actionContext || 0),
            status: 'DONE',
          });
        case 'TOGGLE_PERSONAL':
          return apiClient.patch(`/api/v1/calendar/events/${event.sourceId}/toggle`);
        default:
          return null;
      }
    },
    onSuccess: () => {
      invalidateCalendarAndSources();
      setSelectedEvent(null);
    },
  });

  const handleNavigateRange = (direction) => {
    if (viewMode === 'MONTH') {
      setAnchorDate((prev) => shiftMonths(prev, direction));
    } else if (viewMode === 'WEEK') {
      setAnchorDate((prev) => shiftDays(prev, direction * 7));
    } else {
      setAnchorDate((prev) => shiftDays(prev, direction));
    }
  };

  const toggleModuleFilter = (mod) => {
    setSelectedModules((prev) =>
      prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]
    );
  };

  const openCreateModal = (defaultDate = anchorDate) => {
    setEditingPersonal(null);
    setEvTitle('');
    setEvDesc('');
    setEvStartDate(defaultDate);
    setEvStartTime('');
    setEvEndDate(defaultDate);
    setEvEndTime('');
    setEvCategory('PERSONAL');
    setEvError('');
    setIsEventModalOpen(true);
  };

  useEffect(() => {
    if (addEventTrigger > 0) {
      openCreateModal(anchorDate);
    }
  }, [addEventTrigger]);

  const openEditPersonalModal = (ev) => {
    setEditingPersonal(ev);
    setEvTitle(ev.title || '');
    setEvDesc(ev.description || '');
    setEvStartDate(ev.startDate || todayIst);
    setEvStartTime(ev.startTime || '');
    setEvEndDate(ev.endDate || ev.startDate || todayIst);
    setEvEndTime(ev.endTime || '');
    setEvCategory(ev.category || 'PERSONAL');
    setEvError('');
    setIsEventModalOpen(true);
  };

  const handlePersonalSubmit = (e) => {
    e.preventDefault();
    setEvError('');
    if (!evTitle.trim()) {
      setEvError('Title is required.');
      return;
    }
    const payload = {
      title: evTitle.trim(),
      description: evDesc.trim() || null,
      startDate: evStartDate,
      startTime: evStartTime.trim() || null,
      endDate: evEndDate || evStartDate,
      endTime: evEndTime.trim() || null,
      category: evCategory,
    };
    if (editingPersonal) {
      updatePersonalMutation.mutate({
        id: editingPersonal.sourceId,
        payload: { ...payload, completed: editingPersonal.completed },
      });
    } else {
      createPersonalMutation.mutate(payload);
    }
  };

  const events = Array.isArray(data?.events) ? data.events : [];

  const eventsByDate = useMemo(() => {
    const map = {};
    events.forEach((ev) => {
      let cur = ev.startDate;
      const end = ev.endDate || ev.startDate;
      let guard = 0;
      while (cur <= end && guard < 45) {
        if (cur >= visibleRange.startDate && cur <= visibleRange.endDate) {
          if (!map[cur]) map[cur] = [];
          map[cur].push(ev);
        }
        cur = shiftDays(cur, 1);
        guard++;
      }
    });
    return map;
  }, [events, visibleRange]);

  const calendarDays = useMemo(() => {
    const list = [];
    let cur = visibleRange.startDate;
    while (cur <= visibleRange.endDate) {
      list.push(cur);
      cur = shiftDays(cur, 1);
    }
    return list;
  }, [visibleRange]);

  const upcomingHighlightEvents = useMemo(() => {
    return events
      .filter((ev) => !ev.completed && ev.sourceModule !== 'DAILY_LOG')
      .filter((ev) => ev.status === 'OVERDUE' || ev.startDate >= todayIst)
      .slice(0, 12);
  }, [events, todayIst]);

  const getStatusBadge = (status) => {
    switch (status) {
      case 'PAID':
      case 'COMPLETED':
        return 'bg-[#CDEFE4] text-[#006C60] dark:bg-emerald-500/20 dark:text-emerald-300';
      case 'OVERDUE':
        return 'bg-rose-500/15 text-rose-600 dark:text-rose-400';
      default:
        return 'bg-[#E3E7ED] text-[#435269] dark:bg-slate-800 dark:text-slate-300';
    }
  };

  const headerTitle = useMemo(() => {
    if (viewMode === 'MONTH') {
      return new Intl.DateTimeFormat('en-IN', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(parseUtcDate(anchorDate));
    }
    if (viewMode === 'WEEK') {
      return `${formatHumanDate(visibleRange.startDate)} – ${formatHumanDate(visibleRange.endDate)}`;
    }
    return formatHumanDate(anchorDate);
  }, [viewMode, anchorDate, visibleRange]);

  const renderEventChip = (ev, compact = false) => {
    const meta = MODULE_META[ev.sourceModule] || MODULE_META.PERSONAL;
    return (
      <button
        key={`${ev.eventId}-${compact ? 'c' : 'f'}`}
        type="button"
        onClick={() => setSelectedEvent(ev)}
        className={`w-full text-left rounded-lg border px-2 py-1 transition hover:brightness-95 cursor-pointer flex items-center justify-between gap-1.5 ${
          meta.pill
        } ${ev.completed ? 'opacity-65 line-through' : ''}`}
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <span
            className={`h-1.5 w-1.5 rounded-full shrink-0 ${
              ev.status === 'OVERDUE' ? 'bg-rose-500' : meta.dot
            }`}
          />
          <span className="text-[11px] font-bold truncate">{ev.title}</span>
        </span>
        {!compact && ev.amount !== null && ev.amount !== undefined && (
          <span className="text-[10px] font-extrabold tabular-nums shrink-0">
            ₹{Number(ev.amount).toLocaleString('en-IN')}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div
        className={`flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none ${
          embedded ? 'p-4 sm:p-5' : 'p-6 sm:p-7'
        }`}
      >
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <div className="w-8 h-8 rounded-lg bg-[#DCEBE6] dark:bg-emerald-500/15 flex items-center justify-center">
              <CalendarDays className="h-4 w-4 text-[#245D51] dark:text-emerald-400" />
            </div>
            {embedded ? (
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-[#111923] dark:text-[#F3F7FC]">
                Unified Life Calendar
              </h2>
            ) : (
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111923] dark:text-[#F3F7FC]">
                Unified Life Calendar
              </h1>
            )}
          </div>
          <p className="text-xs sm:text-sm text-[#435269] dark:text-[#91A8BF] font-medium">
            {headerTitle} • Bills, EMIs, dues, habits, learning, savings &amp; personal schedule
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Switcher */}
          <div className="flex p-1 rounded-[11px] bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800">
            {['MONTH', 'WEEK', 'DAY'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`px-3 py-1.5 rounded-[8px] text-xs font-bold transition cursor-pointer ${
                  viewMode === mode
                    ? 'bg-[#111317] text-white dark:bg-[#00CAA7] dark:text-[#042F2E]'
                    : 'text-[#435269] dark:text-slate-400'
                }`}
              >
                {mode.charAt(0) + mode.slice(1).toLowerCase()}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => handleNavigateRange(-1)}
            className="p-2 rounded-[10px] bg-[#E3E7ED] dark:bg-slate-800 border border-[#CCD3DE] dark:border-slate-700 text-[#111923] dark:text-white cursor-pointer"
            title="Previous"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setAnchorDate(todayIst)}
            className="px-3 py-2 rounded-[10px] text-xs font-bold bg-[#E3E7ED] dark:bg-slate-800 border border-[#CCD3DE] dark:border-slate-700 text-[#111923] dark:text-white cursor-pointer"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => handleNavigateRange(1)}
            className="p-2 rounded-[10px] bg-[#E3E7ED] dark:bg-slate-800 border border-[#CCD3DE] dark:border-slate-700 text-[#111923] dark:text-white cursor-pointer"
            title="Next"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          {!embedded && (
            <button
              type="button"
              onClick={() => openCreateModal(anchorDate)}
              className="px-3.5 py-2 rounded-[11px] text-xs font-bold bg-[#00B98B] hover:bg-[#059669] text-[#071C17] flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Add Event</span>
            </button>
          )}
        </div>
      </div>

      {/* Module Filters */}
      <div className="p-4 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#435269] dark:text-slate-400 mr-1">
            <Filter className="h-3.5 w-3.5" /> Modules:
          </span>
          {ALL_MODULES.map((mod) => {
            const active = selectedModules.includes(mod);
            const meta = MODULE_META[mod];
            return (
              <button
                key={mod}
                type="button"
                onClick={() => toggleModuleFilter(mod)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? meta.pill
                    : 'bg-[#E3E7ED] dark:bg-slate-950 text-[#637083] dark:text-slate-500 border-[#CCD3DE] dark:border-slate-800 opacity-60'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
                <span>{meta.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() =>
            setSelectedModules(selectedModules.length === ALL_MODULES.length ? [] : ALL_MODULES)
          }
          className="text-xs font-bold text-[#008F7B] dark:text-[#00CAA7] hover:underline cursor-pointer"
        >
          {selectedModules.length === ALL_MODULES.length ? 'Clear All' : 'Select All'}
        </button>
      </div>

      {/* Main Grid + Upcoming Sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        {/* Calendar View */}
        <div className="xl:col-span-3 p-4 sm:p-6 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800">
          {isLoading ? (
            <div className="py-16 text-center text-xs text-[#435269] dark:text-slate-400">
              Loading unified calendar events...
            </div>
          ) : viewMode === 'MONTH' ? (
            <div className="space-y-2">
              <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-extrabold text-[#435269] dark:text-slate-400 pb-1">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {calendarDays.map((dayStr) => {
                  const dt = parseUtcDate(dayStr);
                  const isInActiveMonth = dt.getUTCMonth() === visibleRange.activeMonth;
                  const isToday = dayStr === todayIst;
                  const dayEvents = eventsByDate[dayStr] || [];

                  return (
                    <div
                      key={dayStr}
                      className={`min-h-[104px] p-1.5 rounded-xl border flex flex-col gap-1 transition ${
                        isToday
                          ? 'bg-[#CDEFE4]/40 dark:bg-emerald-500/10 border-[#00B98B]'
                          : isInActiveMonth
                          ? 'bg-[#E5E9F0] dark:bg-slate-950/70 border-[#CCD3DE] dark:border-slate-800'
                          : 'bg-[#E5E9F0]/45 dark:bg-slate-950/30 border-[#CCD3DE]/50 dark:border-slate-800/50 opacity-65'
                      }`}
                    >
                      <div className="flex items-center justify-between px-1">
                        <button
                          type="button"
                          onClick={() => {
                            setAnchorDate(dayStr);
                            setViewMode('DAY');
                          }}
                          className={`text-[11px] font-extrabold cursor-pointer hover:underline ${
                            isToday
                              ? 'text-[#006C60] dark:text-[#00CAA7]'
                              : 'text-[#111923] dark:text-slate-200'
                          }`}
                        >
                          {dt.getUTCDate()}
                        </button>
                        <button
                          type="button"
                          onClick={() => openCreateModal(dayStr)}
                          title="Add personal event on this date"
                          className="text-[#5E6B7C] hover:text-[#008F7B] text-xs font-bold cursor-pointer"
                        >
                          +
                        </button>
                      </div>

                      <div className="space-y-1 overflow-hidden">
                        {dayEvents.slice(0, 3).map((ev) => renderEventChip(ev, true))}
                        {dayEvents.length > 3 && (
                          <button
                            type="button"
                            onClick={() => {
                              setAnchorDate(dayStr);
                              setViewMode('DAY');
                            }}
                            className="w-full text-left px-1.5 text-[10px] font-bold text-[#008F7B] dark:text-[#00CAA7] hover:underline cursor-pointer"
                          >
                            +{dayEvents.length - 3} more
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : viewMode === 'WEEK' ? (
            <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
              {calendarDays.map((dayStr) => {
                const dt = parseUtcDate(dayStr);
                const isToday = dayStr === todayIst;
                const dayEvents = eventsByDate[dayStr] || [];
                const dayName = new Intl.DateTimeFormat('en-IN', {
                  weekday: 'short',
                  day: 'numeric',
                  timeZone: 'UTC',
                }).format(dt);

                return (
                  <div
                    key={dayStr}
                    className={`p-3 rounded-xl border space-y-2 min-h-[220px] ${
                      isToday
                        ? 'bg-[#CDEFE4]/35 dark:bg-emerald-500/10 border-[#00B98B]'
                        : 'bg-[#E5E9F0] dark:bg-slate-950/70 border-[#CCD3DE] dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between border-b border-[#CCD3DE]/70 dark:border-slate-800 pb-1.5">
                      <span className="text-xs font-extrabold text-[#111923] dark:text-white">
                        {dayName}
                      </span>
                      <button
                        type="button"
                        onClick={() => openCreateModal(dayStr)}
                        className="text-xs font-bold text-[#008F7B] cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                    {dayEvents.length === 0 ? (
                      <p className="text-[11px] text-[#5E6B7C] dark:text-slate-500">No items</p>
                    ) : (
                      <div className="space-y-1.5">{dayEvents.map((ev) => renderEventChip(ev, false))}</div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-[#111923] dark:text-white">
                  Agenda for {formatHumanDate(anchorDate)}
                </h2>
                <button
                  type="button"
                  onClick={() => openCreateModal(anchorDate)}
                  className="text-xs font-bold text-[#008F7B] dark:text-[#00CAA7] hover:underline cursor-pointer"
                >
                  + Add Event for This Day
                </button>
              </div>
              {(eventsByDate[anchorDate] || []).length === 0 ? (
                <div className="p-10 text-center text-xs text-[#435269] dark:text-slate-400 border border-dashed border-[#CCD3DE] dark:border-slate-800 rounded-xl">
                  No events scheduled for {formatHumanDate(anchorDate)}.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {(eventsByDate[anchorDate] || []).map((ev) => {
                    const meta = MODULE_META[ev.sourceModule] || MODULE_META.PERSONAL;
                    return (
                      <div
                        key={ev.eventId}
                        onClick={() => setSelectedEvent(ev)}
                        className="p-4 rounded-xl bg-[#E5E9F0] dark:bg-slate-950/70 border border-[#CCD3DE] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 cursor-pointer hover:border-[#00B98B]"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.pill}`}>
                              {meta.label}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadge(ev.status)}`}>
                              {ev.status}
                            </span>
                            {ev.startTime && (
                              <span className="text-[11px] font-semibold text-[#435269] dark:text-slate-400 flex items-center gap-1">
                                <Clock className="h-3 w-3" /> {ev.startTime}
                              </span>
                            )}
                          </div>
                          <p className={`text-sm font-extrabold text-[#111923] dark:text-white ${ev.completed ? 'line-through opacity-65' : ''}`}>
                            {ev.title}
                          </p>
                          {ev.description && (
                            <p className="text-xs text-[#435269] dark:text-slate-400">{ev.description}</p>
                          )}
                        </div>
                        {ev.amount !== null && ev.amount !== undefined && (
                          <span className="text-base font-black text-[#111923] dark:text-white tabular-nums">
                            ₹{Number(ev.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Upcoming Events Sidebar */}
        <div className="p-5 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-[#111923] dark:text-white">
              Upcoming &amp; Overdue
            </h2>
            <span className="text-xs font-bold text-[#008F7B] dark:text-[#00CAA7]">
              {upcomingHighlightEvents.length}
            </span>
          </div>

          {upcomingHighlightEvents.length === 0 ? (
            <p className="text-xs text-[#435269] dark:text-slate-400 py-8 text-center">
              All deadlines and scheduled events in this window are settled.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
              {upcomingHighlightEvents.map((ev) => {
                const meta = MODULE_META[ev.sourceModule] || MODULE_META.PERSONAL;
                return (
                  <button
                    key={`up-${ev.eventId}`}
                    type="button"
                    onClick={() => setSelectedEvent(ev)}
                    className="w-full text-left p-3 rounded-xl bg-[#E5E9F0] dark:bg-slate-950/70 border border-[#CCD3DE] dark:border-slate-800 hover:border-[#00B98B] transition space-y-1 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.pill}`}>
                        {meta.label}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadge(ev.status)}`}>
                        {ev.status}
                      </span>
                    </div>
                    <p className="text-xs font-extrabold text-[#111923] dark:text-white truncate">
                      {ev.title}
                    </p>
                    <div className="flex items-center justify-between text-[11px] text-[#435269] dark:text-slate-400">
                      <span>{formatHumanDate(ev.startDate)}</span>
                      {ev.amount !== null && ev.amount !== undefined && (
                        <span className="font-bold text-[#111923] dark:text-slate-200 tabular-nums">
                          ₹{Number(ev.amount).toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Event Details Modal */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[22px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      (MODULE_META[selectedEvent.sourceModule] || MODULE_META.PERSONAL).pill
                    }`}
                  >
                    {(MODULE_META[selectedEvent.sourceModule] || MODULE_META.PERSONAL).label}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadge(
                      selectedEvent.status
                    )}`}
                  >
                    {selectedEvent.status}
                  </span>
                </div>
                <h3 className="text-lg font-extrabold text-[#111923] dark:text-white">
                  {selectedEvent.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="p-1.5 rounded-lg text-[#5E6B7C] hover:text-[#111923] dark:hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {selectedEvent.description && (
              <p className="text-xs sm:text-sm text-[#435269] dark:text-slate-300">
                {selectedEvent.description}
              </p>
            )}

            <div className="p-3.5 rounded-xl bg-[#E5E9F0] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#435269] dark:text-slate-400">Date</span>
                <span className="font-bold text-[#111923] dark:text-white">
                  {selectedEvent.startDate}
                  {selectedEvent.endDate && selectedEvent.endDate !== selectedEvent.startDate
                    ? ` → ${selectedEvent.endDate}`
                    : ''}
                </span>
              </div>
              {selectedEvent.startTime && (
                <div className="flex justify-between">
                  <span className="text-[#435269] dark:text-slate-400">Time</span>
                  <span className="font-bold text-[#111923] dark:text-white">
                    {selectedEvent.startTime}
                    {selectedEvent.endTime ? ` – ${selectedEvent.endTime}` : ''}
                  </span>
                </div>
              )}
              {selectedEvent.amount !== null && selectedEvent.amount !== undefined && (
                <div className="flex justify-between">
                  <span className="text-[#435269] dark:text-slate-400">Amount</span>
                  <span className="font-black text-[#008F7B] dark:text-[#00CAA7] tabular-nums">
                    ₹{Number(selectedEvent.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="flex items-center gap-2">
                {selectedEvent.sourceModule === 'PERSONAL' && (
                  <>
                    <button
                      type="button"
                      onClick={() => openEditPersonalModal(selectedEvent)}
                      className="px-3 py-2 rounded-xl text-xs font-bold bg-[#E3E7ED] dark:bg-slate-800 text-[#111923] dark:text-white flex items-center gap-1 cursor-pointer"
                    >
                      <Edit2 className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('Delete this personal calendar event?')) {
                          deletePersonalMutation.mutate(selectedEvent.sourceId);
                        }
                      }}
                      className="px-3 py-2 rounded-xl text-xs font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </>
                )}

                {selectedEvent.sourceRoute && selectedEvent.sourceRoute !== '/calendar' && (
                  <button
                    type="button"
                    onClick={() => {
                      const route = selectedEvent.sourceRoute;
                      setSelectedEvent(null);
                      navigate(route);
                    }}
                    className="px-3 py-2 rounded-xl text-xs font-bold bg-[#E3E7ED] dark:bg-slate-800 text-[#111923] dark:text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Open Source</span>
                  </button>
                )}
              </div>

              {selectedEvent.actionType && selectedEvent.actionType !== 'NONE' && (
                <button
                  type="button"
                  disabled={completeActionMutation.isPending}
                  onClick={() => completeActionMutation.mutate(selectedEvent)}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#00B98B] hover:bg-[#059669] disabled:opacity-50 text-[#071C17] flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  <span>
                    {completeActionMutation.isPending
                      ? 'Updating...'
                      : selectedEvent.completed
                      ? 'Undo Completed'
                      : selectedEvent.actionType === 'LOG_BILL'
                      ? 'Mark Bill Paid'
                      : selectedEvent.actionType === 'PAY_EMI'
                      ? 'Mark EMI Paid'
                      : selectedEvent.actionType === 'SETTLE_DUE'
                      ? 'Settle Full Due'
                      : 'Mark Completed'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Personal Event Modal */}
      {isEventModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[22px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#111923] dark:text-white">
                {editingPersonal ? 'Edit Personal Event' : 'Add Personal Event'}
              </h2>
              <button
                type="button"
                onClick={() => setIsEventModalOpen(false)}
                className="p-1.5 rounded-lg text-[#5E6B7C] hover:text-[#111923] dark:hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {evError && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400 font-semibold">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{evError}</span>
              </div>
            )}

            <form onSubmit={handlePersonalSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#435269] dark:text-slate-300 mb-1">
                  Title *
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  placeholder="Dentist appointment, tax filing..."
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#435269] dark:text-slate-300 mb-1">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={evStartDate}
                    onChange={(e) => {
                      setEvStartDate(e.target.value);
                      if (evEndDate < e.target.value) setEvEndDate(e.target.value);
                    }}
                    className="w-full px-3 py-2 rounded-xl text-sm bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#435269] dark:text-slate-300 mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={evStartTime}
                    onChange={(e) => setEvStartTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-sm bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#435269] dark:text-slate-300 mb-1">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={evEndDate}
                    min={evStartDate}
                    onChange={(e) => setEvEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-sm bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#435269] dark:text-slate-300 mb-1">
                    End Time
                  </label>
                  <input
                    type="time"
                    value={evEndTime}
                    onChange={(e) => setEvEndTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-sm bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#435269] dark:text-slate-300 mb-1">
                  Category
                </label>
                <select
                  value={evCategory}
                  onChange={(e) => setEvCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white"
                >
                  {PERSONAL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#435269] dark:text-slate-300 mb-1">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={evDesc}
                  onChange={(e) => setEvDesc(e.target.value)}
                  placeholder="Optional details or reminder notes..."
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEventModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#E3E7ED] dark:bg-slate-800 text-[#435269] dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createPersonalMutation.isPending || updatePersonalMutation.isPending}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#00B98B] hover:bg-[#059669] disabled:opacity-50 text-[#071C17] flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{editingPersonal ? 'Save Event' : 'Create Event'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
