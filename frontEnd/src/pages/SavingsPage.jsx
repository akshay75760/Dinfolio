import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  PiggyBank,
  Plus,
  Search,
  Edit2,
  Trash2,
  Archive,
  ArchiveRestore,
  ArrowUpCircle,
  ArrowDownCircle,
  Calendar,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertCircle,
  X,
  TrendingUp,
  CreditCard,
} from 'lucide-react';
import apiClient from '../api/apiClient';

const GOAL_CATEGORIES = [
  'EMERGENCY',
  'TRAVEL',
  'GADGET',
  'EDUCATION',
  'HOME',
  'INVESTMENT',
  'OTHER',
];

const PAYMENT_MODES = ['UPI', 'CASH', 'CARD', 'NETBANKING'];

const STATUS_TABS = [
  { key: 'ALL', label: 'All' },
  { key: 'ACTIVE', label: 'Active' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'ARCHIVED', label: 'Archived' },
];

export default function SavingsPage() {
  const queryClient = useQueryClient();

  const todayIst = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  // Filter & Expand State
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState({});

  // Create / Edit Goal Modal State
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [goalName, setGoalName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [deadline, setDeadline] = useState('');
  const [category, setCategory] = useState('EMERGENCY');
  const [description, setDescription] = useState('');
  const [goalError, setGoalError] = useState('');

  // Contribution / Withdrawal / Edit Transaction Modal State
  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [txModalMode, setTxModalMode] = useState('CONTRIBUTION'); // 'CONTRIBUTION' | 'WITHDRAWAL'
  const [activeGoalForTx, setActiveGoalForTx] = useState(null);
  const [editingTx, setEditingTx] = useState(null);
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(todayIst);
  const [txMode, setTxMode] = useState('UPI');
  const [txNote, setTxNote] = useState('');
  const [txError, setTxError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['savings-goals'],
    queryFn: async () => {
      const res = await apiClient.get('/api/v1/savings-goals');
      return res.data;
    },
  });

  const invalidateSavings = () => {
    queryClient.invalidateQueries({ queryKey: ['savings-goals'] });
  };

  const createGoalMutation = useMutation({
    mutationFn: async (payload) => apiClient.post('/api/v1/savings-goals', payload),
    onSuccess: () => {
      invalidateSavings();
      setIsGoalModalOpen(false);
    },
    onError: (err) => setGoalError(err.response?.data?.detail || 'Failed to create savings goal.'),
  });

  const updateGoalMutation = useMutation({
    mutationFn: async ({ id, payload }) => apiClient.put(`/api/v1/savings-goals/${id}`, payload),
    onSuccess: () => {
      invalidateSavings();
      setIsGoalModalOpen(false);
    },
    onError: (err) => setGoalError(err.response?.data?.detail || 'Failed to update savings goal.'),
  });

  const toggleArchiveMutation = useMutation({
    mutationFn: async (id) => apiClient.patch(`/api/v1/savings-goals/${id}/archive`),
    onSuccess: invalidateSavings,
  });

  const deleteGoalMutation = useMutation({
    mutationFn: async (id) => apiClient.delete(`/api/v1/savings-goals/${id}`),
    onSuccess: invalidateSavings,
  });

  const addContributionMutation = useMutation({
    mutationFn: async ({ goalId, payload }) =>
      apiClient.post(`/api/v1/savings-goals/${goalId}/contributions`, payload),
    onSuccess: () => {
      invalidateSavings();
      setIsTxModalOpen(false);
    },
    onError: (err) => setTxError(err.response?.data?.detail || 'Failed to add contribution.'),
  });

  const withdrawMutation = useMutation({
    mutationFn: async ({ goalId, payload }) =>
      apiClient.post(`/api/v1/savings-goals/${goalId}/withdrawals`, payload),
    onSuccess: () => {
      invalidateSavings();
      setIsTxModalOpen(false);
    },
    onError: (err) => setTxError(err.response?.data?.detail || 'Failed to record withdrawal.'),
  });

  const updateTxMutation = useMutation({
    mutationFn: async ({ txId, payload }) =>
      apiClient.put(`/api/v1/savings-goals/transactions/${txId}`, payload),
    onSuccess: () => {
      invalidateSavings();
      setIsTxModalOpen(false);
    },
    onError: (err) => setTxError(err.response?.data?.detail || 'Failed to update transaction.'),
  });

  const deleteTxMutation = useMutation({
    mutationFn: async (txId) => apiClient.delete(`/api/v1/savings-goals/transactions/${txId}`),
    onSuccess: invalidateSavings,
    onError: (err) => {
      window.alert(err.response?.data?.detail || 'Unable to delete transaction.');
    },
  });

  const openCreateGoalModal = () => {
    setEditingGoal(null);
    setGoalName('');
    setTargetAmount('');
    setDeadline('');
    setCategory('EMERGENCY');
    setDescription('');
    setGoalError('');
    setIsGoalModalOpen(true);
  };

  const openEditGoalModal = (goal) => {
    setEditingGoal(goal);
    setGoalName(goal.name || '');
    setTargetAmount(String(goal.targetAmount || ''));
    setDeadline(goal.deadline || '');
    setCategory(goal.category || 'OTHER');
    setDescription(goal.description || '');
    setGoalError('');
    setIsGoalModalOpen(true);
  };

  const openTransactionModal = (goal, mode) => {
    setActiveGoalForTx(goal);
    setEditingTx(null);
    setTxModalMode(mode);
    setTxAmount('');
    setTxDate(todayIst);
    setTxMode('UPI');
    setTxNote('');
    setTxError('');
    setIsTxModalOpen(true);
  };

  const openEditTxModal = (goal, tx) => {
    setActiveGoalForTx(goal);
    setEditingTx(tx);
    setTxModalMode(tx.type);
    setTxAmount(String(tx.amount));
    setTxDate(tx.transactionDate || todayIst);
    setTxMode(tx.paymentMode || 'UPI');
    setTxNote(tx.note || '');
    setTxError('');
    setIsTxModalOpen(true);
  };

  const handleGoalSubmit = (e) => {
    e.preventDefault();
    setGoalError('');
    const parsedTarget = parseFloat(targetAmount);
    if (!goalName.trim()) {
      setGoalError('Goal name is required.');
      return;
    }
    if (isNaN(parsedTarget) || parsedTarget <= 0) {
      setGoalError('Target amount must be greater than zero.');
      return;
    }
    const payload = {
      name: goalName.trim(),
      targetAmount: parsedTarget,
      deadline: deadline || null,
      category: category || 'OTHER',
      description: description.trim() || null,
    };
    if (editingGoal) {
      updateGoalMutation.mutate({ id: editingGoal.id, payload });
    } else {
      createGoalMutation.mutate(payload);
    }
  };

  const handleTxSubmit = (e) => {
    e.preventDefault();
    setTxError('');
    const parsedAmount = parseFloat(txAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setTxError('Amount must be greater than zero.');
      return;
    }
    const payload = {
      amount: parsedAmount,
      transactionDate: txDate || todayIst,
      paymentMode: txMode,
      note: txNote.trim() || null,
    };
    if (editingTx) {
      updateTxMutation.mutate({ txId: editingTx.id, payload });
    } else if (txModalMode === 'WITHDRAWAL') {
      withdrawMutation.mutate({ goalId: activeGoalForTx.id, payload });
    } else {
      addContributionMutation.mutate({ goalId: activeGoalForTx.id, payload });
    }
  };

  const toggleExpand = (id) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const goals = Array.isArray(data?.goals) ? data.goals : [];
  const totalSaved = Number(data?.totalSaved || 0);
  const totalTarget = Number(data?.totalTarget || 0);
  const totalRemaining = Number(data?.totalRemaining || 0);
  const overallProgressPct = Number(data?.overallProgressPct || 0);
  const activeCount = data?.activeCount || 0;
  const completedCount = data?.completedCount || 0;
  const archivedCount = data?.archivedCount || 0;

  const availableCategories = useMemo(() => {
    const set = new Set(GOAL_CATEGORIES);
    goals.forEach((g) => {
      if (g.category) set.add(g.category);
    });
    return ['ALL', ...Array.from(set)];
  }, [goals]);

  const filteredGoals = useMemo(() => {
    return goals.filter((goal) => {
      if (statusFilter !== 'ALL' && goal.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && goal.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${goal.name} ${goal.category} ${goal.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [goals, statusFilter, categoryFilter, searchQuery]);

  const getStatusBadgeStyle = (goal) => {
    if (goal.status === 'COMPLETED') {
      return 'bg-[#CDEFE4] text-[#006C60] border-[#00B98B]/40 dark:bg-emerald-500/20 dark:text-emerald-300';
    }
    if (goal.status === 'ARCHIVED') {
      return 'bg-[#E3E7ED] text-[#435269] border-[#CCD3DE] dark:bg-slate-800 dark:text-slate-400';
    }
    if (goal.overdue) {
      return 'bg-rose-500/15 text-rose-600 border-rose-500/30 dark:text-rose-400';
    }
    return 'bg-sky-500/15 text-sky-700 border-sky-500/30 dark:text-sky-300';
  };

  const getStatusLabel = (goal) => {
    if (goal.status === 'COMPLETED') return 'Completed';
    if (goal.status === 'ARCHIVED') return 'Archived';
    if (goal.overdue) return 'Overdue';
    return 'Active';
  };

  const formatMoney = (val) =>
    Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const isSubmittingGoal = createGoalMutation.isPending || updateGoalMutation.isPending;
  const isSubmittingTx =
    addContributionMutation.isPending || withdrawMutation.isPending || updateTxMutation.isPending;

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 sm:p-7 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none">
        <div>
          <div className="flex items-center gap-2.5 mb-1.5">
            <div className="w-8 h-8 rounded-lg bg-[#DCEBE6] dark:bg-emerald-500/15 flex items-center justify-center">
              <PiggyBank className="h-4 w-4 text-[#245D51] dark:text-emerald-400" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111923] dark:text-[#F3F7FC]">
              Savings Goals
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#435269] dark:text-[#91A8BF] font-medium">
            Track dedicated targets, contributions &amp; withdrawals • Isolated from monthly expenses
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateGoalModal}
          className="bg-[#00B98B] hover:bg-[#059669] text-[#071C17] font-bold text-xs sm:text-sm px-4 py-2.5 rounded-[11px] shadow-sm transition active:scale-[0.99] flex items-center gap-2 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="h-4 w-4 shrink-0 text-[#071C17]" />
          <span>New Savings Goal</span>
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#00B98B]/30 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none">
          <p className="text-xs font-bold text-[#008F7B] dark:text-[#00CAA7]">Total Saved</p>
          <p className="text-2xl sm:text-3xl font-black text-[#008F7B] dark:text-[#00CAA7] mt-1 tracking-tight tabular-nums">
            ₹{formatMoney(totalSaved)}
          </p>
          <p className="text-[11px] text-[#435269] dark:text-[#91A8BF] mt-1.5 font-medium">
            Across active &amp; completed goals
          </p>
        </div>

        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none">
          <p className="text-xs font-bold text-[#435269] dark:text-[#91A8BF]">Total Target</p>
          <p className="text-2xl sm:text-3xl font-black text-[#111923] dark:text-[#F3F7FC] mt-1 tracking-tight tabular-nums">
            ₹{formatMoney(totalTarget)}
          </p>
          <p className="text-[11px] text-[#435269] dark:text-[#91A8BF] mt-1.5 font-medium">
            ₹{formatMoney(totalRemaining)} remaining to reach all
          </p>
        </div>

        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-[#435269] dark:text-[#91A8BF]">Overall Progress</p>
            <TrendingUp className="h-4 w-4 text-[#008F7B] dark:text-[#00CAA7]" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-[#111923] dark:text-[#F3F7FC] mt-1 tracking-tight tabular-nums">
            {overallProgressPct.toFixed(1)}%
          </p>
          <div className="w-full h-2 rounded-full bg-[#DCE1E9] dark:bg-slate-800 overflow-hidden mt-2.5">
            <div
              className="h-full rounded-full bg-[#00B98B] transition-all duration-300"
              style={{ width: `${Math.min(100, overallProgressPct)}%` }}
            />
          </div>
        </div>

        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none">
          <p className="text-xs font-bold text-[#435269] dark:text-[#91A8BF]">Goals Breakdown</p>
          <p className="text-2xl sm:text-3xl font-black text-[#111923] dark:text-[#F3F7FC] mt-1 tracking-tight tabular-nums">
            {activeCount} Active
          </p>
          <p className="text-[11px] text-[#435269] dark:text-[#91A8BF] mt-1.5 font-medium">
            {completedCount} completed • {archivedCount} archived
          </p>
        </div>
      </div>

      {/* Filters & Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3.5 py-1.5 rounded-[10px] text-xs font-bold transition cursor-pointer ${
                statusFilter === tab.key
                  ? 'bg-[#111317] text-white shadow-sm dark:bg-[#00CAA7] dark:text-[#042F2E]'
                  : 'bg-[#E3E7ED] dark:bg-slate-800 text-[#435269] dark:text-slate-300 hover:bg-[#D7DCE4] dark:hover:bg-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 rounded-[10px] text-xs font-semibold bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
          >
            {availableCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'ALL' ? 'All Categories' : cat}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="h-3.5 w-3.5 text-[#5E6B7C] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search goals..."
              className="w-full sm:w-56 pl-8 pr-3 py-2 rounded-[10px] text-xs font-medium bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-slate-100 placeholder-[#5E6B7C] focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
            />
          </div>
        </div>
      </div>

      {/* Goals List */}
      {isLoading ? (
        <div className="p-12 text-center rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 text-sm text-[#435269] dark:text-slate-400">
          Loading savings goals...
        </div>
      ) : filteredGoals.length === 0 ? (
        <div className="p-12 text-center rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#DCEBE6] dark:bg-emerald-500/15 mx-auto flex items-center justify-center">
            <PiggyBank className="h-6 w-6 text-[#008F7B] dark:text-[#00CAA7]" />
          </div>
          <h3 className="text-base font-bold text-[#111923] dark:text-slate-100">
            No savings goals match your filter
          </h3>
          <p className="text-xs text-[#435269] dark:text-slate-400 max-w-md mx-auto">
            Create a goal for an emergency fund, travel plan, gadget, or milestone to start tracking contributions and withdrawals.
          </p>
          {goals.length === 0 && (
            <button
              type="button"
              onClick={openCreateGoalModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#00B98B] hover:bg-[#059669] text-[#071C17] text-xs font-bold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Create First Goal
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredGoals.map((goal) => {
            const isExpanded = !!expandedIds[goal.id];
            const isArchived = goal.status === 'ARCHIVED';
            const transactions = Array.isArray(goal.transactions) ? goal.transactions : [];

            return (
              <div
                key={goal.id}
                className={`p-5 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border transition shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none flex flex-col justify-between gap-4 ${
                  goal.status === 'COMPLETED'
                    ? 'border-[#00B98B]/40'
                    : isArchived
                    ? 'border-[#CCD3DE]/70 dark:border-slate-800 opacity-80'
                    : 'border-[#CCD3DE] dark:border-slate-800'
                }`}
              >
                <div className="space-y-3.5">
                  {/* Top Row: Title, Category, Status & Utility Buttons */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-extrabold text-[#111923] dark:text-[#F3F7FC] truncate">
                          {goal.name}
                        </h3>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E3E7ED] dark:bg-slate-800 text-[#435269] dark:text-slate-300 border border-[#CCD3DE] dark:border-slate-700">
                          {goal.category}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadgeStyle(
                            goal
                          )}`}
                        >
                          {getStatusLabel(goal)}
                        </span>
                      </div>
                      {goal.description && (
                        <p className="text-xs text-[#435269] dark:text-[#91A8BF] mt-1 line-clamp-2">
                          {goal.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditGoalModal(goal)}
                        title="Edit Goal"
                        className="p-1.5 rounded-lg text-[#435269] dark:text-slate-400 hover:bg-[#E3E7ED] dark:hover:bg-slate-800 hover:text-[#111923] dark:hover:text-white transition cursor-pointer"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleArchiveMutation.mutate(goal.id)}
                        title={isArchived ? 'Restore Goal' : 'Archive Goal'}
                        className="p-1.5 rounded-lg text-[#435269] dark:text-slate-400 hover:bg-[#E3E7ED] dark:hover:bg-slate-800 hover:text-amber-600 dark:hover:text-amber-400 transition cursor-pointer"
                      >
                        {isArchived ? (
                          <ArchiveRestore className="h-4 w-4" />
                        ) : (
                          <Archive className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              `Delete "${goal.name}" and all ${transactions.length} recorded transactions?`
                            )
                          ) {
                            deleteGoalMutation.mutate(goal.id);
                          }
                        }}
                        title="Delete Goal"
                        className="p-1.5 rounded-lg text-[#435269] dark:text-slate-400 hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Amounts & Progress Bar */}
                  <div className="p-3.5 rounded-[14px] bg-[#E5E9F0] dark:bg-slate-950/70 border border-[#CCD3DE]/80 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-semibold text-[#435269] dark:text-slate-400 block">
                          Saved
                        </span>
                        <span className="text-xl font-black text-[#008F7B] dark:text-[#00CAA7] tabular-nums">
                          ₹{formatMoney(goal.savedAmount)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[11px] font-semibold text-[#435269] dark:text-slate-400 block">
                          Target
                        </span>
                        <span className="text-sm font-extrabold text-[#111923] dark:text-slate-200 tabular-nums">
                          ₹{formatMoney(goal.targetAmount)}
                        </span>
                      </div>
                    </div>

                    <div className="w-full h-2.5 rounded-full bg-[#D2D9E3] dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          goal.status === 'COMPLETED'
                            ? 'bg-emerald-500'
                            : isArchived
                            ? 'bg-slate-400'
                            : 'bg-[#00B98B]'
                        }`}
                        style={{ width: `${Math.min(100, Number(goal.progressPct || 0))}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold">
                      <span className="text-[#008F7B] dark:text-[#00CAA7]">
                        {Number(goal.progressPct || 0).toFixed(1)}% reached
                      </span>
                      <span className="text-[#435269] dark:text-slate-400">
                        {Number(goal.remainingAmount) > 0
                          ? `₹${formatMoney(goal.remainingAmount)} left`
                          : 'Target achieved!'}
                      </span>
                    </div>
                  </div>

                  {/* Deadline & Monthly Pace */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#435269] dark:text-[#91A8BF]">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 shrink-0" />
                      {goal.deadline ? (
                        <span>
                          Deadline: <strong className="text-[#111923] dark:text-slate-200">{goal.deadline}</strong>
                          {goal.daysRemaining !== null && goal.status !== 'COMPLETED' && (
                            <span
                              className={`ml-1.5 font-bold ${
                                goal.daysRemaining < 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-[#008F7B] dark:text-[#00CAA7]'
                              }`}
                            >
                              ({goal.daysRemaining < 0
                                ? `${Math.abs(goal.daysRemaining)}d overdue`
                                : `${goal.daysRemaining}d left`})
                            </span>
                          )}
                        </span>
                      ) : (
                        <span>No fixed deadline</span>
                      )}
                    </div>

                    {goal.suggestedMonthlySaving && (
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#DCEBE6] dark:bg-emerald-500/10 text-[#245D51] dark:text-emerald-300">
                        ~₹{formatMoney(goal.suggestedMonthlySaving)}/mo needed
                      </span>
                    )}
                  </div>
                </div>

                {/* Action Row & Collapsible History */}
                <div className="pt-2 border-t border-[#CCD3DE]/80 dark:border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isArchived}
                        onClick={() => openTransactionModal(goal, 'CONTRIBUTION')}
                        className="px-3 py-1.5 rounded-[10px] text-xs font-bold bg-[#00B98B] hover:bg-[#059669] disabled:opacity-40 disabled:cursor-not-allowed text-[#071C17] flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <ArrowUpCircle className="h-3.5 w-3.5" />
                        <span>Add Savings</span>
                      </button>
                      <button
                        type="button"
                        disabled={isArchived || Number(goal.savedAmount || 0) <= 0}
                        onClick={() => openTransactionModal(goal, 'WITHDRAWAL')}
                        className="px-3 py-1.5 rounded-[10px] text-xs font-bold bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-40 disabled:cursor-not-allowed text-rose-700 dark:text-rose-300 border border-rose-500/30 flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <ArrowDownCircle className="h-3.5 w-3.5" />
                        <span>Withdraw</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleExpand(goal.id)}
                      className="text-xs font-bold text-[#435269] dark:text-[#91A8BF] hover:text-[#111923] dark:hover:text-white flex items-center gap-1 cursor-pointer"
                    >
                      <span>History ({transactions.length})</span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="rounded-[14px] bg-[#E5E9F0] dark:bg-slate-950/70 border border-[#CCD3DE]/80 dark:border-slate-800 p-3 space-y-2 max-h-64 overflow-y-auto">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#435269] dark:text-slate-400 pb-1.5 border-b border-[#CCD3DE]/70 dark:border-slate-800">
                        <span>In: ₹{formatMoney(goal.totalContributions)}</span>
                        <span>Out: ₹{formatMoney(goal.totalWithdrawals)}</span>
                      </div>

                      {transactions.length === 0 ? (
                        <p className="text-xs text-center py-3 text-[#5E6B7C] dark:text-slate-400">
                          No contributions or withdrawals recorded yet.
                        </p>
                      ) : (
                        transactions.map((tx) => {
                          const isWithdrawal = tx.type === 'WITHDRAWAL';
                          return (
                            <div
                              key={tx.id}
                              className="flex items-center justify-between gap-2 py-1.5 px-2 rounded-lg bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE]/60 dark:border-slate-800 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`font-extrabold tabular-nums ${
                                      isWithdrawal
                                        ? 'text-rose-600 dark:text-rose-400'
                                        : 'text-[#008F7B] dark:text-[#00CAA7]'
                                    }`}
                                  >
                                    {isWithdrawal ? '-' : '+'}₹{formatMoney(tx.amount)}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#E3E7ED] dark:bg-slate-800 text-[#435269] dark:text-slate-300">
                                    {tx.paymentMode}
                                  </span>
                                  <span className="text-[11px] text-[#5E6B7C] dark:text-slate-400">
                                    {tx.transactionDate}
                                  </span>
                                </div>
                                {tx.note && (
                                  <p className="text-[11px] text-[#435269] dark:text-slate-400 truncate mt-0.5">
                                    {tx.note}
                                  </p>
                                )}
                              </div>

                              {!isArchived && (
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => openEditTxModal(goal, tx)}
                                    title="Edit entry"
                                    className="p-1 rounded text-[#435269] dark:text-slate-400 hover:text-[#111923] dark:hover:text-white cursor-pointer"
                                  >
                                    <Edit2 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (window.confirm('Delete this savings transaction?')) {
                                        deleteTxMutation.mutate(tx.id);
                                      }
                                    }}
                                    title="Delete entry"
                                    className="p-1 rounded text-[#435269] dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Goal Modal */}
      {isGoalModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[22px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PiggyBank className="h-5 w-5 text-[#008F7B] dark:text-[#00CAA7]" />
                <h2 className="text-lg font-extrabold text-[#111923] dark:text-[#F3F7FC]">
                  {editingGoal ? 'Edit Savings Goal' : 'New Savings Goal'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsGoalModalOpen(false)}
                className="p-1.5 rounded-lg text-[#5E6B7C] hover:text-[#111923] dark:hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {goalError && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400 font-semibold">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{goalError}</span>
              </div>
            )}

            <form onSubmit={handleGoalSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#435269] dark:text-slate-300 mb-1">
                  Goal Name *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  placeholder="e.g., Emergency Fund, Japan Trip"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#435269] dark:text-slate-300 mb-1">
                    Target Amount (₹) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(e.target.value)}
                    placeholder="50000"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#435269] dark:text-slate-300 mb-1">
                    Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                  >
                    {GOAL_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#435269] dark:text-slate-300 mb-1">
                  Target Deadline (Optional)
                </label>
                <input
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#435269] dark:text-slate-300 mb-1">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={255}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Why this goal matters..."
                  className="w-full px-3.5 py-2 rounded-xl text-sm bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsGoalModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#E3E7ED] dark:bg-slate-800 text-[#435269] dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingGoal}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#00B98B] hover:bg-[#059669] disabled:opacity-50 text-[#071C17] flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{isSubmittingGoal ? 'Saving...' : editingGoal ? 'Save Changes' : 'Create Goal'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Contribution / Withdrawal Modal */}
      {isTxModalOpen && activeGoalForTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[22px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {txModalMode === 'WITHDRAWAL' ? (
                  <ArrowDownCircle className="h-5 w-5 text-rose-500" />
                ) : (
                  <ArrowUpCircle className="h-5 w-5 text-[#008F7B] dark:text-[#00CAA7]" />
                )}
                <div>
                  <h2 className="text-lg font-extrabold text-[#111923] dark:text-[#F3F7FC]">
                    {editingTx
                      ? txModalMode === 'WITHDRAWAL'
                        ? 'Edit Withdrawal'
                        : 'Edit Contribution'
                      : txModalMode === 'WITHDRAWAL'
                      ? 'Withdraw Savings'
                      : 'Add Savings Contribution'}
                  </h2>
                  <p className="text-xs text-[#435269] dark:text-slate-400">
                    {activeGoalForTx.name} • Saved ₹{formatMoney(activeGoalForTx.savedAmount)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsTxModalOpen(false)}
                className="p-1.5 rounded-lg text-[#5E6B7C] hover:text-[#111923] dark:hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {txError && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400 font-semibold">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{txError}</span>
              </div>
            )}

            <form onSubmit={handleTxSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#435269] dark:text-slate-300 mb-1">
                    Amount (₹) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    placeholder="1000"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#435269] dark:text-slate-300 mb-1">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#435269] dark:text-slate-300 mb-1">
                  <span className="inline-flex items-center gap-1">
                    <CreditCard className="h-3.5 w-3.5" /> Payment Mode
                  </span>
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {PAYMENT_MODES.map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setTxMode(mode)}
                      className={`py-2 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                        txMode === mode
                          ? 'bg-[#111317] text-white border-[#111317] dark:bg-[#00CAA7] dark:text-[#042F2E] dark:border-[#00CAA7]'
                          : 'bg-[#E3E7ED] dark:bg-slate-950 text-[#435269] dark:text-slate-300 border-[#CCD3DE] dark:border-slate-800'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#435269] dark:text-slate-300 mb-1">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  maxLength={255}
                  value={txNote}
                  onChange={(e) => setTxNote(e.target.value)}
                  placeholder="Monthly deposit, bonus allocation..."
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsTxModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#E3E7ED] dark:bg-slate-800 text-[#435269] dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingTx}
                  className={`px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-50 flex items-center gap-1.5 cursor-pointer ${
                    txModalMode === 'WITHDRAWAL'
                      ? 'bg-rose-600 hover:bg-rose-700 text-white'
                      : 'bg-[#00B98B] hover:bg-[#059669] text-[#071C17]'
                  }`}
                >
                  <span>
                    {isSubmittingTx
                      ? 'Saving...'
                      : editingTx
                      ? 'Update Entry'
                      : txModalMode === 'WITHDRAWAL'
                      ? 'Confirm Withdrawal'
                      : 'Add Savings'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
