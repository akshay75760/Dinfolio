import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  Wallet,
  Plus,
  Trash2,
  Calendar,
  AlertCircle,
  X,
  Edit2,
  Check,
  CreditCard,
  Tag,
  ArrowUpRight,
  Search,
  Repeat,
  UtensilsCrossed,
  Download,
} from 'lucide-react';
import apiClient from '../api/apiClient';
import TiffinPage from './TiffinPage';

const DEFAULT_CATEGORIES = ['FOOD', 'TRAVEL', 'BILLS', 'SHOPPING', 'HEALTH', 'OTHER'];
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

  const [searchParams, setSearchParams] = useSearchParams();
  const initialSection = searchParams.get('tab') === 'tiffin' ? 'TIFFIN' : 'EXPENSES';
  const [activeSection, setActiveSection] = useState(initialSection);
  const [tiffinExportTrigger, setTiffinExportTrigger] = useState(0);

  useEffect(() => {
    setActiveSection(searchParams.get('tab') === 'tiffin' ? 'TIFFIN' : 'EXPENSES');
  }, [searchParams]);

  const switchSection = (sec) => {
    setActiveSection(sec);
    if (sec === 'TIFFIN') {
      setSearchParams({ tab: 'tiffin' });
    } else {
      setSearchParams({});
    }
  };

  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false);
  const [isBillModalOpen, setIsBillModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [catError, setCatError] = useState('');

  // Fetch Custom + Default Expense Categories
  const { data: catData } = useQuery({
    queryKey: ['expense-categories'],
    queryFn: async () => {
      const res = await apiClient.get('/api/v1/expense-categories');
      return res.data;
    },
  });

  const allCategories = Array.isArray(catData?.all) ? catData.all : DEFAULT_CATEGORIES;
  const filterCategories = ['ALL', ...allCategories];
  const customCategories = Array.isArray(catData?.custom) ? catData.custom : [];

  const createCategoryMutation = useMutation({
    mutationFn: async (name) => apiClient.post('/api/v1/expense-categories', { name }),
    onSuccess: () => {
      setNewCatName('');
      setCatError('');
      queryClient.invalidateQueries({ queryKey: ['expense-categories'] });
    },
    onError: (err) => setCatError(err.response?.data?.detail || 'Failed to add category.'),
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async (id) => apiClient.delete(`/api/v1/expense-categories/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expense-categories'] });
    },
  });

  // Recurring Bill Form State
  const [billTitle, setBillTitle] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billCategory, setBillCategory] = useState('BILLS');
  const [billPaymentMode, setBillPaymentMode] = useState('UPI');
  const [billDueDay, setBillDueDay] = useState('1');
  const [billError, setBillError] = useState('');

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
      setEditingExpense(null);
      setIsModalOpen(false);
      setFormError('');
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (err) => {
      localStorage.setItem(
        'dinfolio_draft_expense',
        JSON.stringify({ amount, category, paymentMode, note, spentDate })
      );
      setFormError(err.response?.data?.detail || 'Failed to record expense. Draft saved locally.');
    },
  });

  // Update Expense Mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }) => {
      return apiClient.put(`/api/v1/expenses/${id}`, payload);
    },
    onSuccess: () => {
      setAmount('');
      setNote('');
      setEditingExpense(null);
      setIsModalOpen(false);
      setFormError('');
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (err) => {
      setFormError(err.response?.data?.detail || 'Failed to update expense.');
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
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });

  // Recurring Bills Queries & Mutations
  const { data: recurringBills = [] } = useQuery({
    queryKey: ['recurring-bills', selectedMonth],
    queryFn: async () => {
      const res = await apiClient.get('/api/v1/recurring-bills', {
        params: { month: selectedMonth },
      });
      return res.data;
    },
  });

  const createBillMutation = useMutation({
    mutationFn: async (payload) => {
      return apiClient.post('/api/v1/recurring-bills', payload);
    },
    onSuccess: () => {
      setBillTitle('');
      setBillAmount('');
      setBillError('');
      setIsBillModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['recurring-bills'] });
    },
    onError: (err) => {
      setBillError(err.response?.data?.detail || 'Failed to add recurring bill.');
    },
  });

  const logBillMutation = useMutation({
    mutationFn: async (id) => {
      return apiClient.post(`/api/v1/recurring-bills/${id}/log`, null, {
        params: { month: selectedMonth },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurring-bills'] });
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });

  const deleteBillMutation = useMutation({
    mutationFn: async (id) => {
      return apiClient.delete(`/api/v1/recurring-bills/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurring-bills'] });
    },
  });

  // Update Budget Mutation (scoped to selectedMonth)
  const updateBudgetMutation = useMutation({
    mutationFn: async (budgetVal) => {
      return apiClient.patch('/api/v1/auth/budget', {
        monthlyBudget: budgetVal,
        month: selectedMonth,
      });
    },
    onSuccess: () => {
      setIsBudgetModalOpen(false);
      setBudgetError('');
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (err) => {
      setBudgetError(err.response?.data?.detail || 'Failed to update budget.');
    },
  });

  const openNewExpenseModal = () => {
    setEditingExpense(null);
    setAmount('');
    setCategory('FOOD');
    setPaymentMode('UPI');
    setNote('');
    setSpentDate(todayIst);
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditExpenseModal = (item) => {
    setEditingExpense(item);
    setAmount(String(item.amount));
    setCategory(item.category || 'FOOD');
    setPaymentMode(item.paymentMode || 'UPI');
    setNote(item.note || '');
    setSpentDate(item.spentDate || todayIst);
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSubmitExpense = (e) => {
    e.preventDefault();
    setFormError('');
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setFormError('Please enter a valid amount greater than 0.');
      return;
    }
    const payload = {
      amount: parsedAmount,
      category,
      paymentMode,
      note: note.trim(),
      spentDate,
    };
    if (editingExpense) {
      updateMutation.mutate({ id: editingExpense.id, payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleSaveBill = (e) => {
    e.preventDefault();
    setBillError('');
    const parsed = parseFloat(billAmount);
    if (!billTitle.trim() || isNaN(parsed) || parsed <= 0) {
      setBillError('Enter a valid bill title and amount.');
      return;
    }
    createBillMutation.mutate({
      title: billTitle.trim(),
      amount: parsed,
      category: billCategory,
      paymentMode: billPaymentMode,
      dueDay: parseInt(billDueDay, 10) || 1,
    });
  };

  const handleSaveBudget = (e) => {
    e.preventDefault();
    const parsed = parseFloat(newBudget);
    if (isNaN(parsed) || parsed < 0) {
      setBudgetError('Please enter a valid non-negative amount');
      return;
    }
    updateBudgetMutation.mutate(parsed);
  };

  const rawExpenses = Array.isArray(data?.items)
    ? data.items
    : Array.isArray(data?.expenses)
    ? data.expenses
    : [];
  const expenses = searchQuery.trim()
    ? rawExpenses.filter((item) => {
        const q = searchQuery.trim().toLowerCase();
        return (
          (item.note || '').toLowerCase().includes(q) ||
          (item.category || '').toLowerCase().includes(q) ||
          (item.paymentMode || '').toLowerCase().includes(q) ||
          String(item.amount).includes(q)
        );
      })
    : rawExpenses;
  const monthTotal = Number(data?.monthTotal || 0);
  const overallMonthTotal = Number(data?.overallMonthTotal ?? data?.monthTotal ?? 0);
  const weekTotal = Number(data?.weekTotal || 0);
  const todayTotal = Number(data?.todayTotal || 0);
  const monthlyBudget = Number(data?.monthlyBudget ?? 0);
  const isCategoryFiltered = selectedCategory !== 'ALL';
  const budgetPct = Number(
    data?.budgetUsedPct != null
      ? data.budgetUsedPct
      : monthlyBudget > 0
      ? Math.min(Math.round((overallMonthTotal / monthlyBudget) * 100), 100)
      : 0
  );
  const isOverBudget = monthlyBudget > 0 && overallMonthTotal > monthlyBudget;

  return (
    <div className="space-y-6">
      {/* =========================================================================
          1. UNIFIED HEADER WITH TABS, MONTH SELECTOR & FIXED-WIDTH ACTION
          ========================================================================= */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 sm:p-7 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none transition-all">
        <div>
          <div className="flex items-center gap-2.5 mb-1.5">
            <div className="w-8 h-8 rounded-lg bg-[#DCEBE6] dark:bg-emerald-500/15 flex items-center justify-center">
              {activeSection === 'TIFFIN' ? (
                <UtensilsCrossed className="h-4 w-4 text-[#245D51] dark:text-emerald-400" />
              ) : (
                <Wallet className="h-4 w-4 text-[#245D51] dark:text-emerald-400" />
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111923] dark:text-[#F3F7FC]">
              {activeSection === 'TIFFIN' ? 'Manage Tiffin' : 'Expenses Tracker'}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#435269] dark:text-[#91A8BF] font-medium">
            {activeSection === 'TIFFIN'
              ? 'Track daily Lunch & Dinner tiffins from the 1st to the last day of each month.'
              : 'Monitor cash outflows, category distribution, and monthly budget limits in IST.'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
          {/* Section Switcher */}
          <div className="flex p-1 rounded-[12px] bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 overflow-x-auto shrink-0">
            <button
              type="button"
              onClick={() => switchSection('EXPENSES')}
              className={`px-3.5 py-1.5 rounded-[9px] text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                activeSection === 'EXPENSES'
                  ? 'bg-[#111317] text-white shadow-sm'
                  : 'text-[#435269] dark:text-slate-400'
              }`}
            >
              Expenses &amp; Bills
            </button>
            <button
              type="button"
              onClick={() => switchSection('TIFFIN')}
              className={`px-3.5 py-1.5 rounded-[9px] text-xs font-bold transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeSection === 'TIFFIN'
                  ? 'bg-[#111317] text-white shadow-sm'
                  : 'text-[#435269] dark:text-slate-400'
              }`}
            >
              <UtensilsCrossed className="h-3.5 w-3.5" />
              <span>Manage Tiffin</span>
            </button>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
            {/* Month Selector */}
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="h-10 bg-[#E3E7ED] dark:bg-slate-800 border border-[#CCD3DE] dark:border-slate-700 text-[#111923] dark:text-white rounded-[11px] px-3 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#245C73] cursor-pointer"
            />

            {/* Fixed-Width Header Action Container */}
            <div className="w-full sm:w-[152px] shrink-0">
              {activeSection === 'EXPENSES' ? (
                <button
                  type="button"
                  onClick={openNewExpenseModal}
                  className="w-full h-10 bg-[#00B98B] hover:bg-[#059669] text-[#071C17] font-bold text-xs sm:text-sm px-4 rounded-[11px] shadow-sm transition active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-4 w-4 shrink-0 text-[#071C17]" />
                  <span>Log Expense</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setTiffinExportTrigger((n) => n + 1)}
                  className="w-full h-10 bg-[#111317] hover:bg-[#282D34] text-white font-bold text-xs sm:text-sm px-4 rounded-[11px] shadow-sm transition active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Download className="h-4 w-4 shrink-0 text-white" />
                  <span>Export CSV</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {activeSection === 'TIFFIN' ? (
        <TiffinPage
          embedded
          controlledMonth={selectedMonth}
          onMonthChange={setSelectedMonth}
          exportTrigger={tiffinExportTrigger}
        />
      ) : (
        <>

      {/* =========================================================================
          2. FOUR TOP KPI CARDS (Today, This Week, Month Total, Budget Progress)
          ========================================================================= */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Today's Spend */}
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none">
          <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
            Today's Outflow {isCategoryFiltered ? `(${selectedCategory})` : '(IST)'}
          </p>
          <p className="text-2xl sm:text-3xl font-black text-[#111923] dark:text-white mt-1 tracking-tight tabular-nums">
            ₹{todayTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <p className="text-[11px] text-[#435269] dark:text-[#91A8BF] mt-1.5 font-medium">
            {isCategoryFiltered ? `${selectedCategory} spend today (${todayIst})` : `Recorded for today (${todayIst})`}
          </p>
        </div>

        {/* Card 2: Weekly Spend */}
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none">
          <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
            This Week's Spend {isCategoryFiltered ? `(${selectedCategory})` : ''}
          </p>
          <p className="text-2xl sm:text-3xl font-black text-[#111923] dark:text-white mt-1 tracking-tight tabular-nums">
            ₹{weekTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <p className="text-[11px] text-[#435269] dark:text-[#91A8BF] mt-1.5 font-medium">
            {isCategoryFiltered ? `${selectedCategory} (Mon–Sun IST)` : 'Current week (Mon–Sun IST)'}
          </p>
        </div>

        {/* Card 3: Month Total */}
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none">
          <div className="flex justify-between items-start gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
                {isCategoryFiltered ? `${selectedCategory} (${selectedMonth})` : `Month Total (${selectedMonth})`}
              </p>
              <p className="text-2xl sm:text-3xl font-black text-[#111923] dark:text-white mt-1 tracking-tight tabular-nums">
                ₹{monthTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </p>
            </div>
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#E3E7ED] dark:bg-slate-800 text-[#111923] dark:text-slate-300 shrink-0">
              {expenses.length} entries
            </span>
          </div>
          <p className="text-[11px] text-[#435269] dark:text-[#91A8BF] mt-1.5 font-medium">
            {isCategoryFiltered ? `Filtered by ${selectedCategory}` : 'Across all categories'}
          </p>
        </div>

        {/* Card 4: Budget Progress */}
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
                Monthly Budget Health
              </p>
              <button
                type="button"
                onClick={() => {
                  setNewBudget(monthlyBudget.toString());
                  setIsBudgetModalOpen(true);
                }}
                className="text-[11px] font-semibold text-[#008F7B] dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Edit2 className="h-3 w-3" />
                <span>{monthlyBudget > 0 ? 'Edit' : 'Set'}</span>
              </button>
            </div>

            <div className="flex items-baseline justify-between mb-1.5">
              <span className="text-lg font-black text-[#111923] dark:text-white">
                ₹{overallMonthTotal.toLocaleString('en-IN')}
              </span>
              <span className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
                / ₹{monthlyBudget.toLocaleString('en-IN')}
              </span>
            </div>

            {/* Accessible Progress Bar */}
            <div className="w-full bg-[#E3E7ED] dark:bg-slate-800 h-2.5 rounded-full overflow-hidden mb-1.5">
              <div
                className={`h-full transition-all duration-300 ${
                  isOverBudget
                    ? 'bg-rose-500'
                    : budgetPct > 80
                    ? 'bg-amber-500'
                    : 'bg-[#00B98B]'
                }`}
                style={{ width: `${Math.min(budgetPct, 100)}%` }}
              />
            </div>
          </div>

          <p className="text-[11px] font-medium text-[#435269] dark:text-[#91A8BF]">
            {monthlyBudget > 0
              ? isOverBudget
                ? `Exceeded budget by ₹${(overallMonthTotal - monthlyBudget).toLocaleString('en-IN')}`
                : `Remaining: ₹${(monthlyBudget - overallMonthTotal).toLocaleString('en-IN')} (${100 - budgetPct}%)`
              : 'Tap "Set" to configure your monthly budget.'}
          </p>
        </div>
      </div>

      {/* =========================================================================
          3. CATEGORY FILTER CHIPS & SEARCH
          ========================================================================= */}
      <div className="p-3.5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
          <span className="text-xs font-bold text-[#435269] dark:text-[#91A8BF] pl-2 pr-1 shrink-0 flex items-center gap-1">
            <Tag className="h-3.5 w-3.5" /> Category:
          </span>
          {filterCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 text-xs font-bold rounded-[10px] transition cursor-pointer shrink-0 ${
                selectedCategory === cat
                  ? 'bg-[#CDEFE4] text-[#006C60] border border-[#00B98B]/50 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40 shadow-sm'
                  : 'bg-[#E3E7ED] dark:bg-slate-800 text-[#435269] dark:text-slate-400 border border-[#CCD3DE] dark:border-slate-700 hover:text-[#111923]'
              }`}
            >
              {cat}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setCatError('');
              setIsCategoryModalOpen(true);
            }}
            className="px-2.5 py-1.5 text-xs font-bold rounded-[10px] bg-[#111317] hover:bg-[#282D34] text-white cursor-pointer shrink-0 flex items-center gap-1"
            title="Add or manage custom categories"
          >
            <Plus className="h-3 w-3" />
            <span>Category</span>
          </button>
        </div>

        <div className="relative w-full lg:w-64 shrink-0">
          <Search className="h-3.5 w-3.5 text-[#637083] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search note, mode, amount..."
            className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-[10px] pl-8 pr-3 py-1.5 text-xs text-[#111923] dark:text-white placeholder-[#637083] focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
          />
        </div>
      </div>

      {/* =========================================================================
          4. TRANSACTIONS LIST WITH DESIGNED EMPTY STATE
          ========================================================================= */}
      <div className="p-6 sm:p-7 rounded-[22px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-bold text-[#111923] dark:text-white">
              Transactions History
            </h2>
            {isCategoryFiltered && (
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#CDEFE4] dark:bg-emerald-500/20 text-[#006C60] dark:text-emerald-300 border border-[#00B98B]/30">
                {selectedCategory}: ₹{monthTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            )}
          </div>
          <span className="text-xs text-[#435269] dark:text-[#91A8BF] font-medium">
            Showing {expenses.length} records
          </span>
        </div>

        {expenses.length === 0 ? (
          <div className="py-14 text-center border border-dashed border-[#CCD3DE] dark:border-slate-800 rounded-2xl flex flex-col items-center justify-center p-6">
            <div className="w-12 h-12 rounded-2xl bg-[#DCEBE6] dark:bg-emerald-500/15 flex items-center justify-center mb-3">
              <Wallet className="h-6 w-6 text-[#245D51] dark:text-emerald-400" />
            </div>
            <p className="text-sm font-bold text-[#111923] dark:text-white">
              No expenses recorded for {selectedMonth}
            </p>
            <p className="text-xs text-[#5E6B7C] dark:text-[#91A8BF] mt-1 max-w-sm">
              Keep your financial awareness razor-sharp. Log your first expenditure for this month in seconds.
            </p>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="mt-4 bg-[#00B98B] hover:bg-[#059669] text-[#071C17] font-bold text-xs px-4 py-2 rounded-xl shadow-sm cursor-pointer"
            >
              + Log First Expense
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#CCD3DE]/70 dark:divide-slate-800/80">
            {expenses.map((item) => (
              <div
                key={item.id}
                className="py-3.5 flex items-center justify-between hover:bg-[#E8EBF0]/50 dark:hover:bg-slate-800/40 px-2 rounded-xl transition-colors"
              >
                <div className="flex items-center gap-3.5 overflow-hidden">
                  <div className="w-9 h-9 rounded-xl bg-[#DCEBE6] dark:bg-emerald-500/15 flex items-center justify-center shrink-0">
                    <CreditCard className="h-4 w-4 text-[#245D51] dark:text-emerald-400" />
                  </div>
                  <div className="overflow-hidden">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#111923] dark:text-white truncate">
                        {item.note || item.category}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#E3E7ED] dark:bg-slate-800 text-[#435269] dark:text-slate-300 shrink-0">
                        {item.category}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#435269] dark:text-[#91A8BF] mt-0.5 font-medium">
                      {item.spentDate} • via {item.paymentMode || 'UPI'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-black text-[#111923] dark:text-white tracking-tight mr-2">
                    ₹{item.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditExpenseModal(item)}
                    className="p-1.5 text-[#637083] hover:text-[#008F7B] hover:bg-[#DCEBE6] dark:hover:bg-emerald-500/15 rounded-lg transition cursor-pointer"
                    title="Edit entry"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(item.id)}
                    className="p-1.5 text-[#637083] hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition cursor-pointer"
                    title="Delete entry"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* =========================================================================
          5. RECURRING MONTHLY BILLS (1-TAP LOG)
          ========================================================================= */}
      <div className="p-6 sm:p-7 rounded-[22px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#DAE7F0] dark:bg-sky-500/15 flex items-center justify-center">
              <Repeat className="h-4 w-4 text-[#2D5F84] dark:text-sky-400" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#111923] dark:text-white">
                Recurring Monthly Bills
              </h2>
              <p className="text-xs text-[#435269] dark:text-[#91A8BF]">
                Fixed bills (rent, Wi-Fi, subscriptions) — 1-tap log for {selectedMonth}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setBillError('');
              setIsBillModalOpen(true);
            }}
            className="bg-[#111317] hover:bg-[#282D34] text-white font-bold text-xs px-3.5 py-2 rounded-[10px] flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Recurring Bill</span>
          </button>
        </div>

        {recurringBills.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#5E6B7C] dark:text-slate-400 border border-dashed border-[#CCD3DE] dark:border-slate-800 rounded-xl">
            No recurring bills saved yet. Add rent, Wi-Fi, or subscriptions for 1-tap monthly logging.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {recurringBills.map((bill) => (
              <div
                key={bill.id}
                className="p-4 rounded-[14px] bg-[#E3E7ED]/70 dark:bg-slate-950/70 border border-[#CCD3DE] dark:border-slate-800 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#111923] dark:text-white truncate">
                    {bill.title}
                  </p>
                  <p className="text-[11px] text-[#435269] dark:text-slate-400 mt-0.5 font-medium">
                    ₹{Number(bill.amount).toLocaleString('en-IN')} • {bill.category} • Day {bill.dueDay}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {bill.loggedThisMonth ? (
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#CDEFE4] text-[#006C60] flex items-center gap-1">
                      <Check className="h-3 w-3" /> Logged
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => logBillMutation.mutate(bill.id)}
                      disabled={logBillMutation.isPending}
                      className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#00B98B] hover:bg-[#059669] text-[#071C17] cursor-pointer"
                    >
                      Log Now
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteBillMutation.mutate(bill.id)}
                    className="p-1.5 text-[#637083] hover:text-rose-500 rounded-lg cursor-pointer"
                    title="Delete recurring bill"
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
          LOG EXPENSE MODAL
          ========================================================================= */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 p-6 sm:p-7 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#DCEBE6] dark:bg-emerald-500/15 flex items-center justify-center">
                  <Wallet className="h-4 w-4 text-[#245D51] dark:text-emerald-400" />
                </div>
                <h3 className="text-base font-bold text-[#111923] dark:text-white">
                  {editingExpense ? 'Edit Expense' : 'Record New Expense'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-[#637083] hover:text-[#111923] p-1 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmitExpense} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1.5">
                  Amount (₹) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  autoFocus
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="e.g. 350.00"
                  className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2.5 px-3.5 text-sm font-semibold text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                />
              </div>

              {/* Category Button Grid */}
              <div>
                <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1.5">
                  Category <span className="text-[#00B98B]">*</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {allCategories.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCategory(c)}
                      className={`py-2 px-2 text-xs font-bold rounded-[11px] border transition cursor-pointer text-center ${
                        category === c
                          ? 'bg-[#00B98B] text-[#071C17] border-[#00B98B] shadow-sm'
                          : 'bg-[#E3E7ED] dark:bg-slate-950 text-[#435269] dark:text-slate-400 border-[#CCD3DE] dark:border-slate-800 hover:border-[#B6C0CD]'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              {/* Payment Mode Button Grid */}
              <div>
                <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1.5">
                  Payment Mode <span className="text-[#00B98B]">*</span>
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {PAYMENT_MODES.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentMode(m)}
                      className={`py-2 px-1 text-[11px] font-bold rounded-[11px] border transition cursor-pointer text-center ${
                        paymentMode === m
                          ? 'bg-[#111317] text-white dark:bg-teal-500 dark:text-slate-950 border-[#111317] dark:border-teal-400 shadow-sm'
                          : 'bg-[#E3E7ED] dark:bg-slate-950 text-[#435269] dark:text-slate-400 border-[#CCD3DE] dark:border-slate-800 hover:border-[#B6C0CD]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1.5">
                  Spent Date (IST) *
                </label>
                <input
                  type="date"
                  required
                  value={spentDate}
                  onChange={(e) => setSpentDate(e.target.value)}
                  className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2.5 px-3.5 text-xs font-semibold text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1.5">
                  Note / Description
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Grocery restock at D-Mart"
                  className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2.5 px-3.5 text-sm text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 text-xs font-semibold rounded-xl bg-[#E8EBF0] dark:bg-slate-800 text-[#435269] dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="px-5 py-2.5 text-xs font-bold rounded-xl bg-[#00B98B] hover:bg-[#059669] text-[#071C17] shadow-sm cursor-pointer"
                >
                  {createMutation.isPending || updateMutation.isPending
                    ? 'Saving...'
                    : editingExpense
                    ? 'Update Expense'
                    : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          BUDGET EDIT MODAL
          ========================================================================= */}
      {isBudgetModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#111923] dark:text-white">
                Set Budget for {selectedMonth}
              </h3>
              <button
                type="button"
                onClick={() => setIsBudgetModalOpen(false)}
                className="text-[#637083] hover:text-[#111923] p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {budgetError && (
              <div className="mb-3 p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-1.5">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{budgetError}</span>
              </div>
            )}

            <form onSubmit={handleSaveBudget} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#435269] dark:text-slate-300 mb-1.5">
                  Monthly Budget Amount (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={newBudget}
                  onChange={(e) => setNewBudget(e.target.value)}
                  placeholder="e.g. 25000"
                  className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2.5 px-3.5 text-sm text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsBudgetModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#E8EBF0] dark:bg-slate-800 text-[#435269] dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateBudgetMutation.isPending}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-[#00B98B] hover:bg-[#059669] text-[#071C17] shadow-sm"
                >
                  Save Budget
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          ADD RECURRING BILL MODAL
          ========================================================================= */}
      {isBillModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#111923] dark:text-white">
                Add Recurring Monthly Bill
              </h3>
              <button
                type="button"
                onClick={() => setIsBillModalOpen(false)}
                className="text-[#637083] hover:text-[#111923] p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {billError && (
              <div className="mb-3 p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-1.5">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{billError}</span>
              </div>
            )}

            <form onSubmit={handleSaveBill} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1.5">
                  Bill Title *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={billTitle}
                  onChange={(e) => setBillTitle(e.target.value)}
                  placeholder="e.g. Room Rent, Fiber Wi-Fi, Netflix"
                  className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-sm text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1.5">
                    Amount (₹) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={billAmount}
                    onChange={(e) => setBillAmount(e.target.value)}
                    placeholder="e.g. 8500"
                    className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-sm text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1.5">
                    Due Day (1–31)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    value={billDueDay}
                    onChange={(e) => setBillDueDay(e.target.value)}
                    className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-sm text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1.5">
                    Category
                  </label>
                  <select
                    value={billCategory}
                    onChange={(e) => setBillCategory(e.target.value)}
                    className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-xs font-semibold text-[#111923] dark:text-white"
                  >
                    {allCategories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1.5">
                    Payment Mode
                  </label>
                  <select
                    value={billPaymentMode}
                    onChange={(e) => setBillPaymentMode(e.target.value)}
                    className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-xs font-semibold text-[#111923] dark:text-white"
                  >
                    {PAYMENT_MODES.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsBillModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#E8EBF0] dark:bg-slate-800 text-[#435269] dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createBillMutation.isPending}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-[#00B98B] hover:bg-[#059669] text-[#071C17] shadow-sm cursor-pointer"
                >
                  {createBillMutation.isPending ? 'Saving...' : 'Save Bill'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MANAGE CUSTOM CATEGORIES MODAL
          ========================================================================= */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#111923] dark:text-white flex items-center gap-2">
                <Tag className="h-4 w-4 text-[#008F7B]" />
                <span>Custom Expense Categories</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(false)}
                className="text-[#637083] hover:text-[#111923] p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {catError && (
              <div className="p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{catError}</span>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (newCatName.trim()) {
                  createCategoryMutation.mutate(newCatName.trim());
                }
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                required
                autoFocus
                maxLength={40}
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="e.g. TIFFIN, RENT, FUEL, GYM"
                className="flex-1 bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-xs font-semibold text-[#111923] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
              />
              <button
                type="submit"
                disabled={createCategoryMutation.isPending || !newCatName.trim()}
                className="px-4 py-2 text-xs font-bold rounded-xl bg-[#00B98B] hover:bg-[#059669] text-[#071C17] cursor-pointer disabled:opacity-50"
              >
                Add
              </button>
            </form>

            <div>
              <p className="text-xs font-bold text-[#435269] dark:text-slate-400 mb-2">
                Your Custom Categories ({customCategories.length})
              </p>
              {customCategories.length === 0 ? (
                <p className="text-xs text-[#637083] dark:text-slate-500 py-3 text-center border border-dashed border-[#CCD3DE] dark:border-slate-800 rounded-xl">
                  No custom categories yet. Default categories (FOOD, TRAVEL, BILLS, SHOPPING, HEALTH, OTHER) are always available.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {customCategories.map((c) => (
                    <span
                      key={c.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E3E7ED] dark:bg-slate-800 border border-[#CCD3DE] dark:border-slate-700 text-xs font-bold text-[#111923] dark:text-white"
                    >
                      <span>{c.name}</span>
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedCategory === c.name) setSelectedCategory('ALL');
                          deleteCategoryMutation.mutate(c.id);
                        }}
                        className="text-[#637083] hover:text-rose-500 cursor-pointer"
                        title="Delete custom category"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
