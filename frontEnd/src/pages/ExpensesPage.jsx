import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Wallet,
  Plus,
  Trash2,
  Calendar,
  AlertCircle,
  X,
  Edit2,
  Check,
} from 'lucide-react';
import apiClient from '../api/apiClient';

const CATEGORIES = ['ALL', 'FOOD', 'TRAVEL', 'BILLS', 'SHOPPING', 'HEALTH', 'OTHER'];
const PAYMENT_MODES = ['UPI', 'CASH', 'CARD', 'NETBANKING'];

export default function ExpensesPage() {
  const queryClient = useQueryClient();
  const currentMonth = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  }).format(new Date()).substring(0, 7);

  const todayIst = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false);

  // Form State
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('FOOD');
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [note, setNote] = useState('');
  const [spentDate, setSpentDate] = useState(todayIst);
  const [formError, setFormError] = useState('');

  // Budget State
  const [newBudget, setNewBudget] = useState('');
  const [budgetError, setBudgetError] = useState('');

  // Restore unsent offline draft if any exists
  useEffect(() => {
    const draft = localStorage.getItem('dinfolio_draft_expense');
    if (draft) {
      try {
        const parsed = JSON.parse(draft);
        if (parsed.amount) setAmount(parsed.amount);
        if (parsed.category) setCategory(parsed.category);
        if (parsed.paymentMode) setPaymentMode(parsed.paymentMode);
        if (parsed.note) setNote(parsed.note);
      } catch (e) {
        // Ignore
      }
    }
  }, []);

  // Fetch Expenses
  const { data, isLoading } = useQuery({
    queryKey: ['expenses', selectedMonth, selectedCategory],
    queryFn: async () => {
      const params = { month: selectedMonth };
      if (selectedCategory !== 'ALL') {
        params.category = selectedCategory;
      }
      const res = await apiClient.get('/api/v1/expenses', { params });
      return res.data;
    },
  });

  // Create Expense Mutation
  const createMutation = useMutation({
    mutationFn: async (payload) => {
      return apiClient.post('/api/v1/expenses', payload);
    },
    onSuccess: () => {
      localStorage.removeItem('dinfolio_draft_expense');
      setAmount('');
      setNote('');
      setIsModalOpen(false);
      setFormError('');
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      localStorage.setItem(
        'dinfolio_draft_expense',
        JSON.stringify({ amount, category, paymentMode, note, spentDate })
      );
      setFormError(err.response?.data?.detail || 'Failed to record expense. Draft saved locally.');
    },
  });

  // Delete Expense Mutation
  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      return apiClient.delete(`/api/v1/expenses/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  // Update Monthly Budget Mutation
  const updateBudgetMutation = useMutation({
    mutationFn: async (budgetVal) => {
      return apiClient.patch('/api/v1/auth/budget', { monthlyBudget: budgetVal });
    },
    onSuccess: (res) => {
      const user = JSON.parse(localStorage.getItem('dinfolio_user') || '{}');
      user.monthlyBudget = res.data.monthlyBudget;
      localStorage.setItem('dinfolio_user', JSON.stringify(user));
      setIsBudgetModalOpen(false);
      setBudgetError('');
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      setBudgetError(err.response?.data?.detail || 'Failed to update budget limit');
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setFormError('');
    if (!amount || parseFloat(amount) <= 0) {
      setFormError('Please enter a valid amount greater than 0');
      return;
    }

    createMutation.mutate({
      amount: parseFloat(amount),
      category,
      paymentMode,
      note: note.trim(),
      spentDate,
    });
  };

  const handleBudgetSubmit = (e) => {
    e.preventDefault();
    setBudgetError('');
    const parsed = parseFloat(newBudget);
    if (isNaN(parsed) || parsed < 0) {
      setBudgetError('Please enter a valid positive number for monthly budget');
      return;
    }
    updateBudgetMutation.mutate(parsed);
  };

  const budgetPct = data?.budgetUsedPct || 0;
  const budgetColor =
    budgetPct >= 90
      ? 'bg-rose-500'
      : budgetPct >= 75
      ? 'bg-amber-500'
      : 'bg-emerald-500';

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/80 p-5 rounded-2xl border border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-emerald-400 mb-1">
            <Wallet className="h-5 w-5" />
            <h1 className="text-xl font-bold text-slate-100">Expenses Tracker</h1>
          </div>
          <p className="text-xs text-slate-400">
            Log in 2–3 taps • Monitor monthly spending leaks
          </p>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
          />

          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-4 py-2 rounded-xl text-xs transition shadow-lg shadow-emerald-500/20"
          >
            <Plus className="h-4 w-4" />
            <span>+ Log Expense</span>
          </button>
        </div>
      </div>

      {/* Monthly Budget & Spending Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl">
          <p className="text-xs text-slate-400 font-medium">Today's Spend</p>
          <p className="text-xl font-bold text-slate-100 mt-1">
            ₹{data?.todayTotal ? Number(data.todayTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '0.00'}
          </p>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl">
          <p className="text-xs text-slate-400 font-medium">Month's Total ({selectedMonth})</p>
          <p className="text-xl font-bold text-slate-100 mt-1">
            ₹{data?.monthTotal ? Number(data.monthTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '0.00'}
          </p>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center text-xs text-slate-400 mb-1">
              <span>Budget Progress</span>
              <span className="font-semibold text-slate-200">{budgetPct.toFixed(1)}%</span>
            </div>
            <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden mt-1.5">
              <div
                className={`h-full transition-all duration-500 ${budgetColor}`}
                style={{ width: `${Math.min(budgetPct, 100)}%` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500 mt-2 pt-1 border-t border-slate-800/80">
            <span>
              Cap: ₹{data?.monthlyBudget ? Number(data.monthlyBudget).toLocaleString('en-IN') : '0'}
            </span>
            <button
              onClick={() => {
                setNewBudget(data?.monthlyBudget ? String(data.monthlyBudget) : '0');
                setIsBudgetModalOpen(true);
              }}
              className="text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1"
            >
              <Edit2 className="h-3 w-3" />
              <span>Set Budget</span>
            </button>
          </div>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition ${
              selectedCategory === cat
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                : 'bg-slate-900/80 text-slate-400 hover:text-slate-200 border border-slate-800'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Expense Transaction List */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-200">
            Transactions ({data?.items?.length || 0})
          </h2>
          <span className="text-xs text-slate-500">Sorted by newest</span>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-xs text-slate-500 animate-pulse">
            Loading expenses...
          </div>
        ) : !data?.items?.length ? (
          <div className="p-12 text-center text-xs text-slate-500">
            No expenses found for this month and filter.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/60">
            {data.items.map((item) => (
              <div
                key={item.id}
                className="p-3.5 sm:p-4 flex items-center justify-between hover:bg-slate-800/30 transition"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-center text-slate-300 font-bold text-xs">
                    {item.category.substring(0, 2)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-slate-200">
                        {item.note || item.category}
                      </p>
                      <span className="text-[10px] bg-slate-800 px-1.5 py-0.5 rounded text-slate-400 border border-slate-700">
                        {item.paymentMode}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                      <Calendar className="h-3 w-3 inline" />
                      {item.spentDate} • {item.category}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold text-slate-100">
                    ₹{Number(item.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                  <button
                    onClick={() => deleteMutation.mutate(item.id)}
                    title="Delete expense"
                    className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick-Add Expense Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-100">Log Quick Expense</h3>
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

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  autoFocus
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="e.g. 150.00"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-lg font-bold text-slate-100 placeholder-slate-600 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Category</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {CATEGORIES.filter((c) => c !== 'ALL').map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCategory(c)}
                      className={`py-1.5 text-xs font-medium rounded-lg border transition ${
                        category === c
                          ? 'bg-emerald-500 text-slate-950 font-bold border-emerald-400'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:bg-slate-800'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Payment Mode</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {PAYMENT_MODES.map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setPaymentMode(mode)}
                      className={`py-1.5 text-[11px] font-medium rounded-lg border transition ${
                        paymentMode === mode
                          ? 'bg-teal-500 text-slate-950 font-bold border-teal-400'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:bg-slate-800'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Spent Date</label>
                <input
                  type="date"
                  required
                  value={spentDate}
                  onChange={(e) => setSpentDate(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Note / Item (Optional)
                </label>
                <input
                  type="text"
                  maxLength={255}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Swiggy Lunch with team"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <button
                type="submit"
                disabled={createMutation.isPending}
                className="w-full mt-2 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-bold py-2.5 rounded-xl text-sm transition shadow-lg shadow-emerald-500/20 disabled:opacity-50"
              >
                {createMutation.isPending ? 'Saving...' : 'Save Expense (2 Taps)'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Monthly Budget Modal */}
      {isBudgetModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-100">Set Monthly Budget</h3>
              <button
                onClick={() => setIsBudgetModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-200 rounded-lg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {budgetError && (
              <div className="mb-4 flex items-center gap-2 p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-400">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{budgetError}</span>
              </div>
            )}

            <form onSubmit={handleBudgetSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Monthly Expense Limit (₹)
                </label>
                <input
                  type="number"
                  step="100"
                  min="0"
                  required
                  autoFocus
                  value={newBudget}
                  onChange={(e) => setNewBudget(e.target.value)}
                  placeholder="e.g. 25000"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-lg font-bold text-slate-100 placeholder-slate-600 focus:outline-none focus:border-emerald-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  We'll alert you with color changes at 80% and 90% utilization.
                </p>
              </div>

              <button
                type="submit"
                disabled={updateBudgetMutation.isPending}
                className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2.5 rounded-xl text-sm transition shadow-lg shadow-emerald-500/20 disabled:opacity-50"
              >
                {updateBudgetMutation.isPending ? 'Updating...' : 'Save Monthly Budget'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
