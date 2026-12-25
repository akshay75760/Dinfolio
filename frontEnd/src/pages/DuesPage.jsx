import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeftRight,
  Plus,
  Search,
  Edit2,
  Trash2,
  CheckCircle2,
  X,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  IndianRupee,
  Clock,
  User,
  Calendar,
  CalendarDays,
  CreditCard,
  Check,
} from 'lucide-react';
import apiClient from '../api/apiClient';
import CalendarPage from './CalendarPage';

const PAYMENT_MODES = ['UPI', 'CASH', 'CARD', 'NETBANKING'];
const FILTER_TABS = [
  { key: 'ALL', label: 'All' },
  { key: 'TO_PAY', label: 'To Pay' },
  { key: 'TO_RECEIVE', label: 'To Receive' },
  { key: 'SETTLED', label: 'Settled' },
  { key: 'OVERDUE', label: 'Overdue' },
];

export default function DuesPage() {
  const queryClient = useQueryClient();

  const todayIst = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  const currentMonth = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  })
    .format(new Date())
    .substring(0, 7);

  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab')?.toUpperCase();

  // Page Section Tab: 'DUES' | 'EMI' | 'CALENDAR'
  const [activeSection, setActiveSection] = useState(
    initialTab === 'EMI' || initialTab === 'CALENDAR' ? initialTab : 'DUES'
  );
  const [calendarAddTrigger, setCalendarAddTrigger] = useState(0);

  // Filter & Search State
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPerson, setSelectedPerson] = useState('ALL');
  const [expandedIds, setExpandedIds] = useState({});
  const [expandedEmiIds, setExpandedEmiIds] = useState({});

  // EMI Modal State
  const [isEmiModalOpen, setIsEmiModalOpen] = useState(false);
  const [editingEmi, setEditingEmi] = useState(null);
  const [emiTitle, setEmiTitle] = useState('');
  const [emiAmount, setEmiAmount] = useState('');
  const [emiStartMonth, setEmiStartMonth] = useState(currentMonth);
  const [emiTotalMonths, setEmiTotalMonths] = useState('12');
  const [emiDueDay, setEmiDueDay] = useState('5');
  const [emiPaymentMode, setEmiPaymentMode] = useState('UPI');
  const [emiDescription, setEmiDescription] = useState('');
  const [emiError, setEmiError] = useState('');

  // Add/Edit Due Modal State
  const [isDueModalOpen, setIsDueModalOpen] = useState(false);
  const [editingDue, setEditingDue] = useState(null);
  const [dueType, setDueType] = useState('TO_PAY');
  const [personName, setPersonName] = useState('');
  const [amount, setAmount] = useState('');
  const [transactionDate, setTransactionDate] = useState(todayIst);
  const [dueDate, setDueDate] = useState('');
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [description, setDescription] = useState('');
  const [dueError, setDueError] = useState('');

  // Add/Edit Repayment or Addition Modal State
  const [isRepModalOpen, setIsRepModalOpen] = useState(false);
  const [repModalMode, setRepModalMode] = useState('REPAYMENT'); // 'REPAYMENT' | 'ADDITION'
  const [activeDueForRep, setActiveDueForRep] = useState(null);
  const [editingRepayment, setEditingRepayment] = useState(null);
  const [repAmount, setRepAmount] = useState('');
  const [repDate, setRepDate] = useState(todayIst);
  const [repMode, setRepMode] = useState('UPI');
  const [repNote, setRepNote] = useState('');
  const [repError, setRepError] = useState('');

  // Fetch Dues Dashboard
  const { data, isLoading } = useQuery({
    queryKey: ['dues'],
    queryFn: async () => {
      const res = await apiClient.get('/api/v1/dues');
      return res.data;
    },
  });

  // Fetch EMI Dashboard
  const { data: emiData, isLoading: isEmiLoading } = useQuery({
    queryKey: ['dues', 'emis'],
    queryFn: async () => {
      const res = await apiClient.get('/api/v1/dues/emis');
      return res.data;
    },
  });

  // EMI Mutations
  const createEmiMutation = useMutation({
    mutationFn: async (payload) => apiClient.post('/api/v1/dues/emis', payload),
    onSuccess: () => {
      setIsEmiModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['dues', 'emis'] });
    },
    onError: (err) => setEmiError(err.response?.data?.detail || 'Failed to save EMI plan.'),
  });

  const updateEmiMutation = useMutation({
    mutationFn: async ({ id, payload }) => apiClient.put(`/api/v1/dues/emis/${id}`, payload),
    onSuccess: () => {
      setIsEmiModalOpen(false);
      setEditingEmi(null);
      queryClient.invalidateQueries({ queryKey: ['dues', 'emis'] });
    },
    onError: (err) => setEmiError(err.response?.data?.detail || 'Failed to update EMI plan.'),
  });

  const deleteEmiMutation = useMutation({
    mutationFn: async (id) => apiClient.delete(`/api/v1/dues/emis/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['dues', 'emis'] }),
  });

  const payEmiMonthMutation = useMutation({
    mutationFn: async ({ id, month }) =>
      apiClient.post(`/api/v1/dues/emis/${id}/pay`, null, { params: { month } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['dues', 'emis'] }),
  });

  const unpayEmiMonthMutation = useMutation({
    mutationFn: async ({ id, month }) =>
      apiClient.delete(`/api/v1/dues/emis/${id}/pay`, { params: { month } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['dues', 'emis'] }),
  });

  // Mutations
  const createDueMutation = useMutation({
    mutationFn: async (payload) => apiClient.post('/api/v1/dues', payload),
    onSuccess: () => {
      setIsDueModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['dues'] });
    },
    onError: (err) => setDueError(err.response?.data?.detail || 'Failed to save entry.'),
  });

  const updateDueMutation = useMutation({
    mutationFn: async ({ id, payload }) => apiClient.put(`/api/v1/dues/${id}`, payload),
    onSuccess: () => {
      setIsDueModalOpen(false);
      setEditingDue(null);
      queryClient.invalidateQueries({ queryKey: ['dues'] });
    },
    onError: (err) => setDueError(err.response?.data?.detail || 'Failed to update entry.'),
  });

  const deleteDueMutation = useMutation({
    mutationFn: async (id) => apiClient.delete(`/api/v1/dues/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['dues'] }),
  });

  const addRepaymentMutation = useMutation({
    mutationFn: async ({ dueId, payload }) =>
      apiClient.post(`/api/v1/dues/${dueId}/repayments`, payload),
    onSuccess: () => {
      setIsRepModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['dues'] });
    },
    onError: (err) => setRepError(err.response?.data?.detail || 'Failed to record payment.'),
  });

  const addAmountMutation = useMutation({
    mutationFn: async ({ dueId, payload }) =>
      apiClient.post(`/api/v1/dues/${dueId}/add-amount`, payload),
    onSuccess: () => {
      setIsRepModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['dues'] });
    },
    onError: (err) => setRepError(err.response?.data?.detail || 'Failed to add amount.'),
  });

  const updateRepaymentMutation = useMutation({
    mutationFn: async ({ repaymentId, payload }) =>
      apiClient.put(`/api/v1/dues/repayments/${repaymentId}`, payload),
    onSuccess: () => {
      setIsRepModalOpen(false);
      setEditingRepayment(null);
      queryClient.invalidateQueries({ queryKey: ['dues'] });
    },
    onError: (err) => setRepError(err.response?.data?.detail || 'Failed to update payment.'),
  });

  const deleteRepaymentMutation = useMutation({
    mutationFn: async (repaymentId) =>
      apiClient.delete(`/api/v1/dues/repayments/${repaymentId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['dues'] }),
  });

  const settleFullMutation = useMutation({
    mutationFn: async ({ id, mode }) =>
      apiClient.post(`/api/v1/dues/${id}/settle`, null, {
        params: { paymentMode: mode },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['dues'] }),
  });

  // Modal Open Helpers
  const openAddEmiModal = () => {
    setEditingEmi(null);
    setEmiTitle('');
    setEmiAmount('');
    setEmiStartMonth(currentMonth);
    setEmiTotalMonths('12');
    setEmiDueDay('5');
    setEmiPaymentMode('UPI');
    setEmiDescription('');
    setEmiError('');
    setIsEmiModalOpen(true);
  };

  const openEditEmiModal = (emi) => {
    setEditingEmi(emi);
    setEmiTitle(emi.title);
    setEmiAmount(String(emi.monthlyAmount));
    setEmiStartMonth(emi.startMonth);
    setEmiTotalMonths(String(emi.totalMonths));
    setEmiDueDay(String(emi.dueDay || 5));
    setEmiPaymentMode(emi.paymentMode || 'UPI');
    setEmiDescription(emi.description || '');
    setEmiError('');
    setIsEmiModalOpen(true);
  };

  const computeEndMonthPreview = (start, count) => {
    if (!start || !/^\d{4}-\d{2}$/.test(start)) return '';
    const months = parseInt(count, 10);
    if (!months || months < 1) return '';
    const [y, m] = start.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + (months - 1), 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  };

  const handleEmiSubmit = (e) => {
    e.preventDefault();
    setEmiError('');
    const parsedAmt = parseFloat(emiAmount);
    const parsedMonths = parseInt(emiTotalMonths, 10);
    if (!emiTitle.trim() || isNaN(parsedAmt) || parsedAmt <= 0 || isNaN(parsedMonths) || parsedMonths < 1) {
      setEmiError('Enter valid EMI title, monthly amount, and months.');
      return;
    }
    const payload = {
      title: emiTitle.trim(),
      monthlyAmount: parsedAmt,
      startMonth: emiStartMonth,
      totalMonths: parsedMonths,
      dueDay: parseInt(emiDueDay, 10) || 5,
      paymentMode: emiPaymentMode,
      description: emiDescription.trim() || null,
    };
    if (editingEmi) {
      updateEmiMutation.mutate({ id: editingEmi.id, payload });
    } else {
      createEmiMutation.mutate(payload);
    }
  };

  const openAddDueModal = () => {
    setEditingDue(null);
    setDueType('TO_PAY');
    setPersonName('');
    setAmount('');
    setTransactionDate(todayIst);
    setDueDate('');
    setPaymentMode('UPI');
    setDescription('');
    setDueError('');
    setIsDueModalOpen(true);
  };

  const openEditDueModal = (entry) => {
    setEditingDue(entry);
    setDueType(entry.type);
    setPersonName(entry.personName);
    setAmount(String(entry.amount));
    setTransactionDate(entry.transactionDate || todayIst);
    setDueDate(entry.dueDate || '');
    setPaymentMode(entry.paymentMode || 'UPI');
    setDescription(entry.description || '');
    setDueError('');
    setIsDueModalOpen(true);
  };

  const openAddRepaymentModal = (entry) => {
    setActiveDueForRep(entry);
    setEditingRepayment(null);
    setRepModalMode('REPAYMENT');
    setRepAmount(String(entry.remainingBalance));
    setRepDate(todayIst);
    setRepMode(entry.paymentMode || 'UPI');
    setRepNote('');
    setRepError('');
    setIsRepModalOpen(true);
  };

  const openAddAmountModal = (entry) => {
    setActiveDueForRep(entry);
    setEditingRepayment(null);
    setRepModalMode('ADDITION');
    setRepAmount('');
    setRepDate(todayIst);
    setRepMode(entry.paymentMode || 'UPI');
    setRepNote('');
    setRepError('');
    setIsRepModalOpen(true);
  };

  const openEditRepaymentModal = (entry, rep) => {
    setActiveDueForRep(entry);
    setEditingRepayment(rep);
    setRepModalMode(rep.recordType === 'ADDITION' ? 'ADDITION' : 'REPAYMENT');
    setRepAmount(String(rep.amount));
    setRepDate(rep.repaymentDate || todayIst);
    setRepMode(rep.paymentMode || 'UPI');
    setRepNote(rep.note || '');
    setRepError('');
    setIsRepModalOpen(true);
  };

  const handleDueSubmit = (e) => {
    e.preventDefault();
    setDueError('');
    const parsed = parseFloat(amount);
    if (!personName.trim()) {
      setDueError('Please enter the person name.');
      return;
    }
    if (isNaN(parsed) || parsed <= 0) {
      setDueError('Amount must be greater than zero.');
      return;
    }
    const payload = {
      type: dueType,
      personName: personName.trim(),
      amount: parsed,
      transactionDate,
      dueDate: dueDate || null,
      paymentMode,
      description: description.trim() || null,
    };
    if (editingDue) {
      updateDueMutation.mutate({ id: editingDue.id, payload });
    } else {
      createDueMutation.mutate(payload);
    }
  };

  const handleRepaymentSubmit = (e) => {
    e.preventDefault();
    setRepError('');
    const parsed = parseFloat(repAmount);
    if (isNaN(parsed) || parsed <= 0) {
      setRepError('Payment amount must be greater than zero.');
      return;
    }
    const payload = {
      amount: parsed,
      repaymentDate: repDate || todayIst,
      paymentMode: repMode,
      note: repNote.trim() || null,
    };
    if (editingRepayment) {
      updateRepaymentMutation.mutate({ repaymentId: editingRepayment.id, payload });
    } else if (repModalMode === 'ADDITION') {
      addAmountMutation.mutate({ dueId: activeDueForRep.id, payload });
    } else {
      addRepaymentMutation.mutate({ dueId: activeDueForRep.id, payload });
    }
  };

  const entries = Array.isArray(data?.entries) ? data.entries : [];
  const toPayTotal = Number(data?.toPayTotal || 0);
  const toReceiveTotal = Number(data?.toReceiveTotal || 0);
  const netBalance = Number(data?.netBalance || 0);
  const pendingCount = data?.pendingCount || 0;
  const overdueCount = data?.overdueCount || 0;

  // Unique person list for person-wise history
  const personNames = Array.from(new Set(entries.map((e) => e.personName))).sort();

  const filteredEntries = entries.filter((entry) => {
    if (activeFilter === 'TO_PAY' && entry.type !== 'TO_PAY') return false;
    if (activeFilter === 'TO_RECEIVE' && entry.type !== 'TO_RECEIVE') return false;
    if (activeFilter === 'SETTLED' && entry.status !== 'SETTLED') return false;
    if (activeFilter === 'OVERDUE' && entry.status !== 'OVERDUE') return false;
    if (selectedPerson !== 'ALL' && entry.personName !== selectedPerson) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const matchName = (entry.personName || '').toLowerCase().includes(q);
      const matchDesc = (entry.description || '').toLowerCase().includes(q);
      if (!matchName && !matchDesc) return false;
    }
    return true;
  });

  const getStatusBadge = (status) => {
    switch (status) {
      case 'SETTLED':
        return 'bg-[#CDEFE4] text-[#006C60] border-[#00B98B]/40 dark:bg-emerald-500/20 dark:text-emerald-300';
      case 'OVERDUE':
        return 'bg-rose-500/15 text-rose-600 border-rose-500/30 dark:text-rose-400';
      case 'PARTIALLY_PAID':
        return 'bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-300';
      default:
        return 'bg-[#E3E7ED] text-[#435269] border-[#CCD3DE] dark:bg-slate-800 dark:text-slate-300';
    }
  };

  const formatStatusLabel = (status) => {
    if (status === 'PARTIALLY_PAID') return 'Partially Paid';
    return status.charAt(0) + status.slice(1).toLowerCase();
  };

  const emis = Array.isArray(emiData?.emis) ? emiData.emis : [];
  const monthlyEmiTotal = Number(emiData?.monthlyEmiTotal || 0);
  const totalRemainingEmi = Number(emiData?.totalRemainingBalance || 0);
  const activeEmiCount = emiData?.activeEmiCount || 0;
  const overdueEmiCount = emiData?.overdueEmiCount || 0;
  const overdueEmiAmount = Number(emiData?.overdueEmiAmount || 0);

  return (
    <div className="space-y-6">
      {/* =========================================================================
          1. HEADER WITH DUES / EMI SWITCHER
          ========================================================================= */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 sm:p-7 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.045)] dark:shadow-none">
        <div>
          <div className="flex items-center gap-2.5 mb-1.5">
            <div className="w-8 h-8 rounded-lg bg-[#DCEBE6] dark:bg-emerald-500/15 flex items-center justify-center">
              <ArrowLeftRight className="h-4 w-4 text-[#245D51] dark:text-emerald-400" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111923] dark:text-[#F3F7FC]">
              Dues & EMI Manager
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#435269] dark:text-[#91A8BF] font-medium">
            Track To Pay, To Receive, monthly EMI schedules &amp; unified calendar • Separate from expenses
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
          {/* Section Switcher (Fixed Tab Navigation) */}
          <div className="flex p-1 rounded-[12px] bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 overflow-x-auto shrink-0">
            <button
              type="button"
              onClick={() => {
                setCalendarAddTrigger(0);
                setActiveSection('DUES');
              }}
              className={`px-3.5 py-1.5 rounded-[9px] text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                activeSection === 'DUES'
                  ? 'bg-[#111317] text-white shadow-sm'
                  : 'text-[#435269] dark:text-slate-400'
              }`}
            >
              Dues ({entries.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setCalendarAddTrigger(0);
                setActiveSection('EMI');
              }}
              className={`px-3.5 py-1.5 rounded-[9px] text-xs font-bold transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeSection === 'EMI'
                  ? 'bg-[#111317] text-white shadow-sm'
                  : 'text-[#435269] dark:text-slate-400'
              }`}
            >
              <span>EMI Tracker ({emis.length})</span>
              {overdueEmiCount > 0 && (
                <span className="h-2 w-2 rounded-full bg-rose-500" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setCalendarAddTrigger(0);
                setActiveSection('CALENDAR');
              }}
              className={`px-3.5 py-1.5 rounded-[9px] text-xs font-bold transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeSection === 'CALENDAR'
                  ? 'bg-[#111317] text-white shadow-sm'
                  : 'text-[#435269] dark:text-slate-400'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              <span>Calendar</span>
            </button>
          </div>

          {/* Fixed-Width Header Action Button Container */}
          <div className="w-full sm:w-[168px] shrink-0">
            <button
              type="button"
              onClick={() => {
                if (activeSection === 'DUES') {
                  openAddDueModal();
                } else if (activeSection === 'EMI') {
                  openAddEmiModal();
                } else {
                  setCalendarAddTrigger((n) => n + 1);
                }
              }}
              className="w-full h-10 bg-[#00B98B] hover:bg-[#059669] text-[#071C17] font-bold text-xs sm:text-sm px-4 rounded-[11px] shadow-sm transition active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4 shrink-0 text-[#071C17]" />
              <span>
                {activeSection === 'DUES'
                  ? 'Add Due Entry'
                  : activeSection === 'EMI'
                  ? 'Add EMI Plan'
                  : 'Add Event'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {activeSection === 'CALENDAR' ? (
        <CalendarPage embedded addEventTrigger={calendarAddTrigger} />
      ) : activeSection === 'DUES' ? (
        <>

      {/* =========================================================================
          2. DASHBOARD KPI CARDS (To Pay, To Receive, Net Balance)
          ========================================================================= */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* To Pay */}
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-rose-500/30 dark:border-rose-500/30 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none">
          <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
            To Pay (You Owe)
          </p>
          <p className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400 mt-1 tracking-tight tabular-nums">
            ₹{toPayTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <p className="text-[11px] text-[#435269] dark:text-[#91A8BF] mt-1.5 font-medium">
            Outstanding payable balance
          </p>
        </div>

        {/* To Receive */}
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#00B98B]/40 dark:border-teal-500/30 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none">
          <p className="text-xs font-bold text-[#008F7B] dark:text-teal-400">
            To Receive (Owed to You)
          </p>
          <p className="text-2xl sm:text-3xl font-black text-[#008F7B] dark:text-teal-400 mt-1 tracking-tight tabular-nums">
            ₹{toReceiveTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <p className="text-[11px] text-[#435269] dark:text-[#91A8BF] mt-1.5 font-medium">
            Outstanding receivable balance
          </p>
        </div>

        {/* Net Balance */}
        <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
              Net Balance
            </p>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#E3E7ED] dark:bg-slate-800 text-[#111923] dark:text-slate-300">
              {pendingCount} pending{overdueCount > 0 ? ` • ${overdueCount} overdue` : ''}
            </span>
          </div>
          <p
            className={`text-2xl sm:text-3xl font-black mt-1 tracking-tight tabular-nums ${
              netBalance >= 0
                ? 'text-[#008F7B] dark:text-teal-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {netBalance >= 0 ? '+' : '-'}₹
            {Math.abs(netBalance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <p className="text-[11px] text-[#435269] dark:text-[#91A8BF] mt-1.5 font-medium">
            {netBalance >= 0 ? 'Net receivable position' : 'Net payable position'}
          </p>
        </div>
      </div>

      {/* =========================================================================
          3. SEARCH, PERSON FILTER & STATUS TABS
          ========================================================================= */}
      <div className="p-4 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-bold rounded-[10px] transition cursor-pointer shrink-0 ${
                  activeFilter === tab.key
                    ? 'bg-[#111317] text-white'
                    : 'bg-[#E3E7ED] dark:bg-slate-800 text-[#435269] dark:text-slate-400 border border-[#CCD3DE] dark:border-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search & Person Selector */}
          <div className="flex flex-col sm:flex-row gap-2">
            {personNames.length > 0 && (
              <select
                value={selectedPerson}
                onChange={(e) => setSelectedPerson(e.target.value)}
                className="bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-[10px] px-3 py-1.5 text-xs font-semibold text-[#111923] dark:text-white"
              >
                <option value="ALL">All People ({personNames.length})</option>
                {personNames.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            )}

            <div className="relative w-full sm:w-56">
              <Search className="h-3.5 w-3.5 text-[#637083] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search person or note..."
                className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-[10px] pl-8 pr-3 py-1.5 text-xs text-[#111923] dark:text-white placeholder-[#637083] focus:outline-none focus:ring-2 focus:ring-[#00B98B]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          4. DUES LIST WITH REPAYMENT PROGRESS & HISTORY
          ========================================================================= */}
      {isLoading ? (
        <div className="p-12 text-center text-xs text-[#637083] animate-pulse">
          Loading dues...
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="p-12 text-center rounded-[20px] border border-dashed border-[#CCD3DE] dark:border-slate-800 bg-[#EFF1F5]/70 dark:bg-slate-900/40">
          <ArrowLeftRight className="h-8 w-8 text-[#637083] mx-auto mb-2 opacity-60" />
          <p className="text-sm font-bold text-[#111923] dark:text-white">
            No matching due entries
          </p>
          <p className="text-xs text-[#435269] dark:text-slate-400 mt-1">
            Add a To Pay or To Receive entry to start tracking balances and repayments.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredEntries.map((entry) => {
            const isToPay = entry.type === 'TO_PAY';
            const isSettled = entry.status === 'SETTLED';
            const isExpanded = !!expandedIds[entry.id];

            return (
              <div
                key={entry.id}
                className="p-5 sm:p-6 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.035)] dark:shadow-none space-y-4"
              >
                {/* Top Row */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                          isToPay
                            ? 'bg-rose-500/15 text-rose-600 border-rose-500/30 dark:text-rose-400'
                            : 'bg-teal-500/15 text-[#008F7B] border-teal-500/30 dark:text-teal-300'
                        }`}
                      >
                        {isToPay ? 'TO PAY' : 'TO RECEIVE'}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${getStatusBadge(
                          entry.status
                        )}`}
                      >
                        {formatStatusLabel(entry.status)}
                      </span>
                      <span className="text-[11px] font-semibold text-[#637083] dark:text-slate-400">
                        {entry.paymentMode}
                      </span>
                    </div>

                    <h3 className="text-base sm:text-lg font-extrabold text-[#111923] dark:text-white flex items-center gap-2">
                      <User className="h-4 w-4 text-[#637083]" />
                      <span>{entry.personName}</span>
                    </h3>

                    <p className="text-xs text-[#435269] dark:text-slate-400 flex flex-wrap items-center gap-3">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" /> Txn: {entry.transactionDate}
                      </span>
                      {entry.dueDate && (
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" /> Due: {entry.dueDate}
                        </span>
                      )}
                      {entry.description && <span>• {entry.description}</span>}
                    </p>
                  </div>

                  {/* Amounts */}
                  <div className="sm:text-right shrink-0">
                    <p className="text-xs font-semibold text-[#637083] dark:text-slate-400">
                      Remaining Balance
                    </p>
                    <p
                      className={`text-xl sm:text-2xl font-black tabular-nums ${
                        isSettled
                          ? 'text-[#008F7B] dark:text-emerald-400'
                          : isToPay
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-[#008F7B] dark:text-teal-400'
                      }`}
                    >
                      ₹{Number(entry.remainingBalance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </p>
                    <p className="text-[11px] text-[#637083] dark:text-slate-400 font-medium tabular-nums">
                      Total: ₹{Number(entry.amount).toLocaleString('en-IN')} • Paid: ₹
                      {Number(entry.paidAmount).toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>

                {/* Progress Bar */}
                <div>
                  <div className="flex justify-between text-[11px] font-semibold text-[#435269] dark:text-slate-400 mb-1">
                    <span>Repayment Progress</span>
                    <span>{entry.progressPct}%</span>
                  </div>
                  <div className="w-full bg-[#D5DDE6] dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 rounded-full ${
                        isToPay ? 'bg-rose-500' : 'bg-[#00B98B]'
                      }`}
                      style={{ width: `${Math.min(entry.progressPct, 100)}%` }}
                    />
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#CCD3DE]/80 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-2">
                    {!isSettled && (
                      <>
                        <button
                          type="button"
                          onClick={() => openAddRepaymentModal(entry)}
                          className={`px-3 py-1.5 rounded-[10px] text-xs font-bold transition cursor-pointer flex items-center gap-1 ${
                            isToPay
                              ? 'bg-rose-600 hover:bg-rose-500 text-white'
                              : 'bg-[#00B98B] hover:bg-[#059669] text-[#071C17]'
                          }`}
                        >
                          <IndianRupee className="h-3.5 w-3.5" />
                          <span>Record Payment</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            settleFullMutation.mutate({ id: entry.id, mode: entry.paymentMode })
                          }
                          disabled={settleFullMutation.isPending}
                          className="px-3 py-1.5 rounded-[10px] text-xs font-bold bg-[#111317] hover:bg-[#282D34] text-white cursor-pointer flex items-center gap-1"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Settle Full</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => openAddAmountModal(entry)}
                      className="px-3 py-1.5 rounded-[10px] text-xs font-bold bg-[#DAE7F0] hover:bg-[#C2D6E6] text-[#2D5F84] dark:bg-sky-500/20 dark:text-sky-300 cursor-pointer flex items-center gap-1"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Amount</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedIds((prev) => ({ ...prev, [entry.id]: !prev[entry.id] }))
                      }
                      className="px-3 py-1.5 rounded-[10px] text-xs font-semibold bg-[#E3E7ED] dark:bg-slate-800 text-[#111923] dark:text-slate-300 border border-[#CCD3DE] dark:border-slate-700 cursor-pointer flex items-center gap-1"
                    >
                      <span>History ({entry.repayments?.length || 0})</span>
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditDueModal(entry)}
                      className="p-2 rounded-lg text-[#435269] hover:text-[#111923] dark:text-slate-400 dark:hover:text-white bg-[#E3E7ED] dark:bg-slate-800 cursor-pointer"
                      title="Edit due entry"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Delete due entry for "${entry.personName}"?`)) {
                          deleteDueMutation.mutate(entry.id);
                        }
                      }}
                      className="p-2 rounded-lg text-[#435269] hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 bg-[#E3E7ED] dark:bg-slate-800 cursor-pointer"
                      title="Delete due entry"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Expandable Transaction & Repayment History */}
                {isExpanded && (
                  <div className="pt-3 border-t border-[#CCD3DE]/60 dark:border-slate-800 space-y-2">
                    <p className="text-xs font-bold text-[#111923] dark:text-slate-200">
                      Transaction & Repayment History
                    </p>
                    {!entry.repayments?.length ? (
                      <p className="text-xs text-[#637083] dark:text-slate-400">
                        No additions or repayments recorded yet.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {entry.repayments.map((rep) => {
                          const isAddition = rep.recordType === 'ADDITION';
                          return (
                            <div
                              key={rep.id}
                              className="p-3 rounded-xl bg-[#E3E7ED]/70 dark:bg-slate-950/70 border border-[#CCD3DE] dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                    isAddition
                                      ? 'bg-sky-500/15 text-sky-700 border-sky-500/30 dark:text-sky-300'
                                      : 'bg-[#CDEFE4] text-[#006C60] border-[#00B98B]/40 dark:bg-emerald-500/20 dark:text-emerald-300'
                                  }`}
                                >
                                  {isAddition ? '+ ADDED' : 'SETTLED / PAID'}
                                </span>
                                <span className="font-extrabold text-[#111923] dark:text-white">
                                  {isAddition ? '+' : '-'}₹
                                  {Number(rep.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                </span>
                                <span className="text-[#435269] dark:text-slate-400">
                                  {rep.repaymentDate} • {rep.paymentMode}
                                  {rep.note ? ` • ${rep.note}` : ''}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => openEditRepaymentModal(entry, rep)}
                                  className="p-1.5 text-[#637083] hover:text-[#111923] dark:hover:text-white cursor-pointer"
                                  title="Edit record"
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteRepaymentMutation.mutate(rep.id)}
                                  className="p-1.5 text-[#637083] hover:text-rose-500 cursor-pointer"
                                  title="Delete record"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
        </>
      ) : (
        <>
          {/* =========================================================================
              EMI SUMMARY KPI CARDS
              ========================================================================= */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none">
              <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
                This Month's EMI ({currentMonth})
              </p>
              <p className="text-2xl sm:text-3xl font-black text-[#111923] dark:text-white mt-1 tracking-tight tabular-nums">
                ₹{monthlyEmiTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </p>
              <p className="text-[11px] text-[#435269] dark:text-[#91A8BF] mt-1.5 font-medium">
                {activeEmiCount} active EMI plan{activeEmiCount === 1 ? '' : 's'}
              </p>
            </div>

            <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-rose-500/30 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none">
              <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                Total Remaining EMI
              </p>
              <p className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400 mt-1 tracking-tight tabular-nums">
                ₹{totalRemainingEmi.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </p>
              <p className="text-[11px] text-[#435269] dark:text-[#91A8BF] mt-1.5 font-medium">
                Remaining across all active EMIs
              </p>
            </div>

            <div className="p-5 rounded-[18px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.03)] dark:shadow-none">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#435269] dark:text-[#91A8BF]">
                  Overdue EMIs
                </p>
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                    overdueEmiCount > 0
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      : 'bg-[#CDEFE4] text-[#006C60]'
                  }`}
                >
                  {overdueEmiCount} {overdueEmiCount === 1 ? 'plan' : 'plans'}
                </span>
              </div>
              <p
                className={`text-2xl sm:text-3xl font-black mt-1 tracking-tight tabular-nums ${
                  overdueEmiCount > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-[#008F7B] dark:text-emerald-400'
                }`}
              >
                ₹{overdueEmiAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </p>
              <p className="text-[11px] text-[#435269] dark:text-[#91A8BF] mt-1.5 font-medium">
                {overdueEmiCount > 0 ? 'Unpaid past/due EMI amount' : 'All EMIs up to date'}
              </p>
            </div>
          </div>

          {/* =========================================================================
              EMI PLANS LIST
              ========================================================================= */}
          {isEmiLoading ? (
            <div className="p-12 text-center text-xs text-[#637083] animate-pulse">
              Loading EMI schedules...
            </div>
          ) : emis.length === 0 ? (
            <div className="p-12 text-center rounded-[20px] border border-dashed border-[#CCD3DE] dark:border-slate-800 bg-[#EFF1F5]/70 dark:bg-slate-900/40">
              <CreditCard className="h-8 w-8 text-[#637083] mx-auto mb-2 opacity-60" />
              <p className="text-sm font-bold text-[#111923] dark:text-white">
                No EMI plans added yet
              </p>
              <p className="text-xs text-[#435269] dark:text-slate-400 mt-1">
                Add your phone, laptop, or appliance EMI to track monthly payments from start to end month.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {emis.map((emi) => {
                const isExpanded = !!expandedEmiIds[emi.id];
                const currentMonthEntry = (emi.months || []).find((m) => m.month === currentMonth);
                const isCurrentMonthPaid = currentMonthEntry?.status === 'SETTLED';
                const canPayCurrentMonth = !!currentMonthEntry && !isCurrentMonthPaid;

                const emiBadgeClass =
                  emi.currentStatus === 'COMPLETED' || emi.currentStatus === 'SETTLED'
                    ? 'bg-[#CDEFE4] text-[#006C60] border-[#00B98B]/40 dark:bg-emerald-500/20 dark:text-emerald-300'
                    : emi.currentStatus === 'OVERDUE'
                    ? 'bg-rose-500/15 text-rose-600 border-rose-500/30 dark:text-rose-400'
                    : 'bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-300';

                return (
                  <div
                    key={emi.id}
                    className="p-5 sm:p-6 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-[0_4px_18px_rgba(37,46,62,0.035)] dark:shadow-none space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${emiBadgeClass}`}>
                            {emi.currentStatus}
                          </span>
                          <span className="text-[11px] font-semibold text-[#637083] dark:text-slate-400">
                            {emi.startMonth} → {emi.endMonth} ({emi.totalMonths} months)
                          </span>
                          <span className="text-[11px] font-semibold text-[#637083] dark:text-slate-400">
                            • Due Day {emi.dueDay} • {emi.paymentMode}
                          </span>
                        </div>

                        <h3 className="text-base sm:text-lg font-extrabold text-[#111923] dark:text-white">
                          {emi.title}
                        </h3>
                        {emi.description && (
                          <p className="text-xs text-[#435269] dark:text-slate-400">
                            {emi.description}
                          </p>
                        )}
                      </div>

                      <div className="sm:text-right shrink-0">
                        <p className="text-xl sm:text-2xl font-black text-[#111923] dark:text-white tabular-nums">
                          ₹{Number(emi.monthlyAmount).toLocaleString('en-IN')}{' '}
                          <span className="text-xs font-semibold text-[#637083]">/ mo</span>
                        </p>
                        <p className="text-[11px] text-[#637083] dark:text-slate-400 font-medium tabular-nums">
                          {emi.paidMonthsCount} / {emi.totalMonths} paid • Remaining: ₹
                          {Number(emi.totalRemainingAmount).toLocaleString('en-IN')}
                          {emi.overdueMonthsCount > 0 && (
                            <span className="text-rose-600 dark:text-rose-400 font-bold ml-1.5">
                              • Overdue ({emi.overdueMonthsCount}): ₹
                              {(emi.overdueMonthsCount * Number(emi.monthlyAmount)).toLocaleString('en-IN')}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div>
                      <div className="flex justify-between text-[11px] font-semibold text-[#435269] dark:text-slate-400 mb-1">
                        <span>EMI Completion ({emi.paidMonthsCount} of {emi.totalMonths} months)</span>
                        <span>{emi.progressPct}%</span>
                      </div>
                      <div className="w-full bg-[#D5DDE6] dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 rounded-full ${
                            emi.overdueMonthsCount > 0 ? 'bg-rose-500' : 'bg-[#00B98B]'
                          }`}
                          style={{ width: `${Math.min(emi.progressPct, 100)}%` }}
                        />
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#CCD3DE]/80 dark:border-slate-800">
                      <div className="flex flex-wrap items-center gap-2">
                        {canPayCurrentMonth && (
                          <button
                            type="button"
                            onClick={() => payEmiMonthMutation.mutate({ id: emi.id, month: currentMonth })}
                            className="px-3 py-1.5 rounded-[10px] text-xs font-bold bg-[#00B98B] hover:bg-[#059669] text-[#071C17] cursor-pointer flex items-center gap-1"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Mark {currentMonth} Paid</span>
                          </button>
                        )}
                        {isCurrentMonthPaid && (
                          <span className="px-3 py-1.5 rounded-[10px] text-xs font-bold bg-[#CDEFE4] text-[#006C60] flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{currentMonth} Settled</span>
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedEmiIds((prev) => ({ ...prev, [emi.id]: !prev[emi.id] }))
                          }
                          className="px-3 py-1.5 rounded-[10px] text-xs font-semibold bg-[#E3E7ED] dark:bg-slate-800 text-[#111923] dark:text-slate-300 border border-[#CCD3DE] dark:border-slate-700 cursor-pointer flex items-center gap-1"
                        >
                          <span>Monthly Schedule ({emi.totalMonths})</span>
                          {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditEmiModal(emi)}
                          className="p-2 rounded-lg text-[#435269] hover:text-[#111923] dark:text-slate-400 dark:hover:text-white bg-[#E3E7ED] dark:bg-slate-800 cursor-pointer"
                          title="Edit EMI plan"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Delete EMI plan "${emi.title}"?`)) {
                              deleteEmiMutation.mutate(emi.id);
                            }
                          }}
                          className="p-2 rounded-lg text-[#435269] hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 bg-[#E3E7ED] dark:bg-slate-800 cursor-pointer"
                          title="Delete EMI plan"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Month-by-Month Schedule */}
                    {isExpanded && (
                      <div className="pt-3 border-t border-[#CCD3DE]/60 dark:border-slate-800">
                        <p className="text-xs font-bold text-[#111923] dark:text-slate-200 mb-2.5">
                          Month-by-Month EMI Schedule ({emi.startMonth} to {emi.endMonth})
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                          {(emi.months || []).map((m) => {
                            const isSettled = m.status === 'SETTLED';
                            const isOverdue = m.status === 'OVERDUE';
                            return (
                              <button
                                key={m.month}
                                type="button"
                                onClick={() =>
                                  isSettled
                                    ? unpayEmiMonthMutation.mutate({ id: emi.id, month: m.month })
                                    : payEmiMonthMutation.mutate({ id: emi.id, month: m.month })
                                }
                                className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                                  isSettled
                                    ? 'bg-[#DCEBE6] dark:bg-emerald-500/15 border-[#00B98B]/50'
                                    : isOverdue
                                    ? 'bg-rose-500/10 border-rose-500/40'
                                    : 'bg-[#E3E7ED]/70 dark:bg-slate-950/70 border-[#CCD3DE] dark:border-slate-800'
                                }`}
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-extrabold text-[#111923] dark:text-white">
                                    {m.month}
                                  </span>
                                  <span
                                    className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                                      isSettled
                                        ? 'bg-[#00B98B] text-[#071C17]'
                                        : isOverdue
                                        ? 'bg-rose-600 text-white'
                                        : 'bg-[#CCD3DE] dark:bg-slate-800 text-[#435269] dark:text-slate-300'
                                    }`}
                                  >
                                    {m.status}
                                  </span>
                                </div>
                                <p className="text-[11px] font-semibold text-[#435269] dark:text-slate-400 mt-1">
                                  ₹{Number(m.amount).toLocaleString('en-IN')}
                                  {m.paidDate ? ` • ${m.paidDate}` : ''}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* =========================================================================
          ADD / EDIT DUE MODAL
          ========================================================================= */}
      {isDueModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[22px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#111923] dark:text-white">
                {editingDue ? 'Edit Due Entry' : 'Add Due Entry'}
              </h3>
              <button
                type="button"
                onClick={() => setIsDueModalOpen(false)}
                className="text-[#637083] hover:text-[#111923] p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {dueError && (
              <div className="mb-3 p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{dueError}</span>
              </div>
            )}

            <form onSubmit={handleDueSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDueType('TO_PAY')}
                  className={`py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                    dueType === 'TO_PAY'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-[#E3E7ED] dark:bg-slate-950 text-[#435269] dark:text-slate-400 border-[#CCD3DE] dark:border-slate-800'
                  }`}
                >
                  To Pay (Borrowed)
                </button>
                <button
                  type="button"
                  onClick={() => setDueType('TO_RECEIVE')}
                  className={`py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                    dueType === 'TO_RECEIVE'
                      ? 'bg-[#00B98B] text-[#071C17] border-[#00B98B]'
                      : 'bg-[#E3E7ED] dark:bg-slate-950 text-[#435269] dark:text-slate-400 border-[#CCD3DE] dark:border-slate-800'
                  }`}
                >
                  To Receive (Lent)
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1">
                  Person Name *
                </label>
                <input
                  type="text"
                  required
                  value={personName}
                  onChange={(e) => setPersonName(e.target.value)}
                  placeholder="e.g. Rahul, Amit"
                  className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-sm text-[#111923] dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1">
                    Amount (₹) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g. 5000"
                    className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-sm text-[#111923] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1">
                    Payment Mode
                  </label>
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                    className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-xs font-semibold text-[#111923] dark:text-white"
                  >
                    {PAYMENT_MODES.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1">
                    Transaction Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={transactionDate}
                    onChange={(e) => setTransactionDate(e.target.value)}
                    className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-xs font-semibold text-[#111923] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1">
                    Due Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-xs font-semibold text-[#111923] dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Trip split or emergency loan"
                  className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-xs text-[#111923] dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsDueModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#E8EBF0] dark:bg-slate-800 text-[#435269] dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createDueMutation.isPending || updateDueMutation.isPending}
                  className="px-5 py-2 text-xs font-bold rounded-xl bg-[#00B98B] hover:bg-[#059669] text-[#071C17] cursor-pointer"
                >
                  {editingDue ? 'Update Entry' : 'Save Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          RECORD / EDIT REPAYMENT MODAL
          ========================================================================= */}
      {isRepModalOpen && activeDueForRep && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-[22px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#111923] dark:text-white">
                {editingRepayment
                  ? repModalMode === 'ADDITION'
                    ? 'Edit Added Amount'
                    : 'Edit Payment'
                  : repModalMode === 'ADDITION'
                  ? `Add Amount • ${activeDueForRep.personName}`
                  : `Record Payment • ${activeDueForRep.personName}`}
              </h3>
              <button
                type="button"
                onClick={() => setIsRepModalOpen(false)}
                className="text-[#637083] hover:text-[#111923] p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {repError && (
              <div className="mb-3 p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{repError}</span>
              </div>
            )}

            <form onSubmit={handleRepaymentSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1">
                  Amount (₹) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  autoFocus
                  value={repAmount}
                  onChange={(e) => setRepAmount(e.target.value)}
                  className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-sm text-[#111923] dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={repDate}
                    onChange={(e) => setRepDate(e.target.value)}
                    className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-xs font-semibold text-[#111923] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1">
                    Mode
                  </label>
                  <select
                    value={repMode}
                    onChange={(e) => setRepMode(e.target.value)}
                    className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-xs font-semibold text-[#111923] dark:text-white"
                  >
                    {PAYMENT_MODES.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  value={repNote}
                  onChange={(e) => setRepNote(e.target.value)}
                  placeholder="e.g. Paid half via UPI"
                  className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-xs text-[#111923] dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsRepModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#E8EBF0] dark:bg-slate-800 text-[#435269] dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    addRepaymentMutation.isPending ||
                    updateRepaymentMutation.isPending ||
                    addAmountMutation.isPending
                  }
                  className="px-5 py-2 text-xs font-bold rounded-xl bg-[#00B98B] hover:bg-[#059669] text-[#071C17] cursor-pointer"
                >
                  {repModalMode === 'ADDITION' ? 'Add Amount' : 'Save Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          ADD / EDIT EMI PLAN MODAL
          ========================================================================= */}
      {isEmiModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[22px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#111923] dark:text-white">
                {editingEmi ? 'Edit EMI Plan' : 'Add EMI Plan'}
              </h3>
              <button
                type="button"
                onClick={() => setIsEmiModalOpen(false)}
                className="text-[#637083] hover:text-[#111923] p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {emiError && (
              <div className="mb-3 p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{emiError}</span>
              </div>
            )}

            <form onSubmit={handleEmiSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1">
                  EMI Title *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={emiTitle}
                  onChange={(e) => setEmiTitle(e.target.value)}
                  placeholder="e.g. Phone EMI, Laptop EMI"
                  className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-sm text-[#111923] dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1">
                    EMI Price / Month (₹) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={emiAmount}
                    onChange={(e) => setEmiAmount(e.target.value)}
                    placeholder="e.g. 4500"
                    className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-sm text-[#111923] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1">
                    Total Months *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="360"
                    required
                    value={emiTotalMonths}
                    onChange={(e) => setEmiTotalMonths(e.target.value)}
                    placeholder="e.g. 12"
                    className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-sm text-[#111923] dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1">
                    Start Month *
                  </label>
                  <input
                    type="month"
                    required
                    value={emiStartMonth}
                    onChange={(e) => setEmiStartMonth(e.target.value)}
                    className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-xs font-semibold text-[#111923] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1">
                    End Month (Auto)
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={computeEndMonthPreview(emiStartMonth, emiTotalMonths)}
                    className="w-full bg-[#E3E7ED]/60 dark:bg-slate-950/60 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-xs font-bold text-[#435269] dark:text-slate-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1">
                    Due Day (1–31)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    value={emiDueDay}
                    onChange={(e) => setEmiDueDay(e.target.value)}
                    className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-xs font-semibold text-[#111923] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1">
                    Payment Mode
                  </label>
                  <select
                    value={emiPaymentMode}
                    onChange={(e) => setEmiPaymentMode(e.target.value)}
                    className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-xs font-semibold text-[#111923] dark:text-white"
                  >
                    {PAYMENT_MODES.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111923] dark:text-slate-300 mb-1">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  value={emiDescription}
                  onChange={(e) => setEmiDescription(e.target.value)}
                  placeholder="e.g. HDFC No-Cost EMI"
                  className="w-full bg-[#E3E7ED] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 rounded-xl py-2 px-3 text-xs text-[#111923] dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEmiModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#E8EBF0] dark:bg-slate-800 text-[#435269] dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createEmiMutation.isPending || updateEmiMutation.isPending}
                  className="px-5 py-2 text-xs font-bold rounded-xl bg-[#00B98B] hover:bg-[#059669] text-[#071C17] cursor-pointer"
                >
                  {editingEmi ? 'Update EMI' : 'Save EMI'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
