import { db, generateTempId } from './db';
import { MutationQueue } from './MutationQueue';
import {
  offlineAnalyticsEngine,
  getTodayIst,
  getCurrentYearMonthIst,
  toWeekMonday,
} from './offlineAnalyticsEngine';
import { syncEngine } from './SyncEngine';

function getCurrentUserId() {
  try {
    const raw = localStorage.getItem('dinfolio_user');
    if (!raw) return null;
    const u = JSON.parse(raw);
    return u?.id ?? null;
  } catch {
    return null;
  }
}

async function hasLocalDatabaseReady(userId) {
  if (!userId) return false;
  const row = await db.syncMeta.get([userId, 'priorityComplete']);
  return !!(row && row.value === true);
}

function normalizePath(url = '') {
  return url.split('?')[0];
}

export function shouldBypassOfflineAdapter(url = '') {
  const path = normalizePath(url);
  return (
    path.startsWith('/api/v1/health') ||
    path.startsWith('/api/v1/sync/') ||
    path === '/api/v1/auth/login' ||
    path === '/api/v1/auth/register' ||
    path === '/api/v1/auth/refresh' ||
    path === '/api/v1/auth/password' ||
    path.endsWith('/export')
  );
}

function triggerBackgroundSync(userId) {
  setTimeout(() => {
    syncEngine.syncNow(userId, { runBackgroundHistory: false });
  }, 50);
}

export async function handleOfflineRequest(config) {
  const userId = getCurrentUserId();
  if (!userId || shouldBypassOfflineAdapter(config.url)) {
    return null;
  }

  const ready = await hasLocalDatabaseReady(userId);
  if (!ready) {
    return null; // Let initial pre-bootstrap requests use server until bootstrap finishes
  }

  const method = (config.method || 'GET').toUpperCase();
  const path = normalizePath(config.url || '');
  const params = config.params || {};
  const body =
    typeof config.data === 'string' && config.data.trim()
      ? JSON.parse(config.data)
      : config.data || {};

  // =========================================================================
  // READS (Instant IndexedDB Response)
  // =========================================================================
  if (method === 'GET') {
    if (path === '/api/v1/dashboard/today') {
      return { status: 200, data: await offlineAnalyticsEngine.getTodayDashboard(userId, params.date) };
    }
    if (path === '/api/v1/expenses') {
      return { status: 200, data: await offlineAnalyticsEngine.getExpenses(userId, params) };
    }
    if (path === '/api/v1/expense-categories') {
      return { status: 200, data: await offlineAnalyticsEngine.getExpenseCategories(userId) };
    }
    if (path === '/api/v1/recurring-bills') {
      return { status: 200, data: await offlineAnalyticsEngine.getRecurringBills(userId, params.month) };
    }
    if (path === '/api/v1/tiffin') {
      return { status: 200, data: await offlineAnalyticsEngine.getMonthlyTiffin(userId, params.month) };
    }
    if (path === '/api/v1/logs') {
      return { status: 200, data: await offlineAnalyticsEngine.getDailyLogs(userId, params.date) };
    }
    if (path === '/api/v1/targets/today') {
      return { status: 200, data: await offlineAnalyticsEngine.getTodayTargets(userId, params.date) };
    }
    if (path === '/api/v1/targets') {
      return {
        status: 200,
        data: await offlineAnalyticsEngine.getAllTargets(userId, params.includeArchived !== false),
      };
    }
    if (path === '/api/v1/learning') {
      return { status: 200, data: await offlineAnalyticsEngine.getWeeklyLearning(userId, params.weekStart) };
    }
    if (path === '/api/v1/dues') {
      return { status: 200, data: await offlineAnalyticsEngine.getDuesDashboard(userId) };
    }
    if (path === '/api/v1/dues/emis') {
      return { status: 200, data: await offlineAnalyticsEngine.getEmiDashboard(userId) };
    }
    if (path === '/api/v1/savings-goals') {
      return { status: 200, data: await offlineAnalyticsEngine.getSavingsDashboard(userId) };
    }
    if (path === '/api/v1/analytics/overview') {
      return { status: 200, data: await offlineAnalyticsEngine.getAnalyticsOverview(userId, params.month) };
    }
    if (path === '/api/v1/analytics/forecast') {
      return { status: 200, data: await offlineAnalyticsEngine.getFinancialForecast(userId, params.month) };
    }
    if (path === '/api/v1/weekly-review') {
      return { status: 200, data: await offlineAnalyticsEngine.getWeeklyReviewOverview(userId, params.weekStart) };
    }
    if (path === '/api/v1/weekly-review/history') {
      return { status: 200, data: await offlineAnalyticsEngine.getWeeklyReviewHistory(userId) };
    }
    if (path === '/api/v1/calendar') {
      const types = params.types ? String(params.types).split(',') : null;
      return {
        status: 200,
        data: await offlineAnalyticsEngine.getUnifiedCalendar(userId, params.startDate, params.endDate, types),
      };
    }
    return null;
  }

  // Forecast simulation (read-only math, no DB mutation)
  if (method === 'POST' && path === '/api/v1/analytics/forecast/simulate') {
    return { status: 200, data: await offlineAnalyticsEngine.getFinancialForecast(userId, body.month, body) };
  }

  // =========================================================================
  // WRITES (Atomic Local IndexedDB + Persistent Queue)
  // =========================================================================
  const res = await handleOfflineWrite(userId, method, path, params, body);
  if (res) {
    triggerBackgroundSync(userId);
  }
  return res;
}

async function handleOfflineWrite(userId, method, path, params, body) {
  let match;

  // 1. Expenses
  if (method === 'POST' && path === '/api/v1/expenses') {
    const tempId = generateTempId();
    const record = {
      id: tempId,
      userId,
      amount: Number(body.amount),
      category: String(body.category || 'OTHER').trim().toUpperCase(),
      paymentMode: body.paymentMode || 'UPI',
      note: body.note ? String(body.note).trim() : null,
      spentDate: body.spentDate || getTodayIst(),
      createdAt: new Date().toISOString(),
      version: 1,
      _pendingSync: true,
    };
    await MutationQueue.enqueueAndApply({
      userId,
      module: 'EXPENSE',
      operationType: 'CREATE',
      recordId: tempId,
      payload: record,
      localApply: (t) => t.put(record),
    });
    return { status: 201, data: record };
  }
  if ((match = path.match(/^\/api\/v1\/expenses\/(-?\d+)$/))) {
    const id = Number(match[1]);
    const existing = await db.expenses.get([userId, id]);
    if (method === 'PUT' && existing) {
      const updated = {
        ...existing,
        amount: Number(body.amount),
        category: String(body.category || existing.category).trim().toUpperCase(),
        paymentMode: body.paymentMode || existing.paymentMode,
        note: body.note !== undefined ? (body.note ? String(body.note).trim() : null) : existing.note,
        spentDate: body.spentDate || existing.spentDate,
        _pendingSync: true,
      };
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'EXPENSE',
        operationType: 'UPDATE',
        recordId: id,
        expectedVersion: existing.version ?? 1,
        payload: updated,
        localApply: (t) => t.put(updated),
      });
      return { status: 200, data: updated };
    }
    if (method === 'DELETE' && existing) {
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'EXPENSE',
        operationType: 'DELETE',
        recordId: id,
        expectedVersion: existing.version ?? 1,
        localApply: (t) => t.delete([userId, id]),
      });
      return { status: 204, data: null };
    }
  }

  // 2. Expense Categories
  if (method === 'POST' && path === '/api/v1/expense-categories') {
    const tempId = generateTempId();
    const name = String(body.name || '').trim().toUpperCase();
    const record = { id: tempId, userId, name, createdAt: new Date().toISOString(), version: 1, _pendingSync: true };
    await MutationQueue.enqueueAndApply({
      userId,
      module: 'EXPENSE_CATEGORY',
      operationType: 'CREATE',
      recordId: tempId,
      payload: { name },
      localApply: (t) => t.put(record),
    });
    return { status: 201, data: { id: tempId, name } };
  }
  if (method === 'DELETE' && (match = path.match(/^\/api\/v1\/expense-categories\/(-?\d+)$/))) {
    const id = Number(match[1]);
    const existing = await db.expenseCategories.get([userId, id]);
    await MutationQueue.enqueueAndApply({
      userId,
      module: 'EXPENSE_CATEGORY',
      operationType: 'DELETE',
      recordId: id,
      expectedVersion: existing?.version ?? 1,
      localApply: (t) => t.delete([userId, id]),
    });
    return { status: 204, data: null };
  }

  // 3. Monthly Budget & User Profile Preferences
  if (method === 'PATCH' && path === '/api/v1/auth/budget') {
    const budgetMonth = body.month || getCurrentYearMonthIst();
    const existing = await db.monthlyBudgets.where('[userId+budgetMonth]').equals([userId, budgetMonth]).first();
    const recordId = existing ? existing.id : generateTempId();
    const record = {
      id: recordId,
      userId,
      budgetMonth,
      amount: Number(body.monthlyBudget),
      updatedAt: new Date().toISOString(),
      version: existing?.version ?? 1,
      _pendingSync: true,
    };
    await MutationQueue.enqueueAndApply({
      userId,
      module: 'MONTHLY_BUDGET',
      operationType: existing ? 'UPDATE' : 'CREATE',
      recordId,
      expectedVersion: existing?.version ?? null,
      payload: { budgetMonth, amount: Number(body.monthlyBudget) },
      localApply: (t) => t.put(record),
    });
    return { status: 200, data: { monthlyBudget: record.amount } };
  }
  if (method === 'PATCH' && path === '/api/v1/auth/profile') {
    const pref = await db.userPreferences.get([userId, userId]);
    const updated = { ...(pref || { id: userId, userId }), fullName: String(body.fullName).trim(), _pendingSync: true };
    await MutationQueue.enqueueAndApply({
      userId,
      module: 'USER_PREFERENCE',
      operationType: 'UPDATE',
      recordId: userId,
      expectedVersion: pref?.version ?? 1,
      payload: { fullName: updated.fullName },
      localApply: (t) => t.put(updated),
    });
    return { status: 200, data: updated };
  }
  if (method === 'PATCH' && path === '/api/v1/tiffin/rate') {
    const pref = await db.userPreferences.get([userId, userId]);
    const rate = Number(body.rate);
    const updated = { ...(pref || { id: userId, userId }), tiffinRate: rate, _pendingSync: true };
    await MutationQueue.enqueueAndApply({
      userId,
      module: 'USER_PREFERENCE',
      operationType: 'UPDATE',
      recordId: userId,
      expectedVersion: pref?.version ?? 1,
      payload: { tiffinRate: rate },
      localApply: (t) => t.put(updated),
    });
    return { status: 200, data: { mealRate: rate } };
  }

  // 4. Recurring Bills
  if (method === 'POST' && path === '/api/v1/recurring-bills') {
    const tempId = generateTempId();
    const record = {
      id: tempId,
      userId,
      title: String(body.title).trim(),
      amount: Number(body.amount),
      category: String(body.category || 'BILLS').trim().toUpperCase(),
      paymentMode: body.paymentMode || 'UPI',
      dueDay: Number(body.dueDay || 1),
      lastLoggedMonth: null,
      createdAt: new Date().toISOString(),
      version: 1,
      _pendingSync: true,
    };
    await MutationQueue.enqueueAndApply({
      userId,
      module: 'RECURRING_BILL',
      operationType: 'CREATE',
      recordId: tempId,
      payload: record,
      localApply: (t) => t.put(record),
    });
    return { status: 201, data: { ...record, loggedForMonth: false } };
  }
  if (method === 'POST' && (match = path.match(/^\/api\/v1\/recurring-bills\/(-?\d+)\/log$/))) {
    const id = Number(match[1]);
    const bill = await db.recurringBills.get([userId, id]);
    if (bill) {
      const targetMonth = params.month || getCurrentYearMonthIst();
      const updated = { ...bill, lastLoggedMonth: targetMonth, _pendingSync: true };
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'RECURRING_BILL',
        operationType: 'UPDATE',
        recordId: id,
        expectedVersion: bill.version ?? 1,
        payload: { action: 'LOG_BILL', month: targetMonth },
        localApply: (t) => t.put(updated),
      });
      // Also reflect immediate local expense entry so offline analytics/forecasts never miss it
      const expTempId = generateTempId();
      const spentDate = targetMonth === getCurrentYearMonthIst() ? getTodayIst() : `${targetMonth}-${String(Math.min(bill.dueDay || 1, 28)).padStart(2, '0')}`;
      await db.expenses.put({
        id: expTempId,
        userId,
        amount: bill.amount,
        category: bill.category,
        paymentMode: bill.paymentMode,
        note: `${bill.title} (Recurring)`,
        spentDate,
        createdAt: new Date().toISOString(),
        version: 1,
        _pendingSync: true,
      });
      return { status: 201, data: { id: expTempId } };
    }
  }
  if (method === 'DELETE' && (match = path.match(/^\/api\/v1\/recurring-bills\/(-?\d+)$/))) {
    const id = Number(match[1]);
    const existing = await db.recurringBills.get([userId, id]);
    await MutationQueue.enqueueAndApply({
      userId,
      module: 'RECURRING_BILL',
      operationType: 'DELETE',
      recordId: id,
      expectedVersion: existing?.version ?? 1,
      localApply: (t) => t.delete([userId, id]),
    });
    return { status: 204, data: null };
  }

  // 5. Tiffin Toggle
  if (method === 'PUT' && path === '/api/v1/tiffin/toggle') {
    const entryDate = body.date;
    const existing = await db.tiffinEntries.where('[userId+entryDate]').equals([userId, entryDate]).first();
    const pref = await db.userPreferences.get([userId, userId]);
    const defaultRate = Number(pref?.tiffinRate ?? 70);
    const id = existing ? existing.id : generateTempId();
    const meal = String(body.mealType || '').toUpperCase();
    const next = {
      id,
      userId,
      entryDate,
      lunchReceived: existing?.lunchReceived || false,
      lunchTime: existing?.lunchTime || null,
      lunchNote: existing?.lunchNote || null,
      lunchPrice: existing?.lunchPrice ?? null,
      dinnerReceived: existing?.dinnerReceived || false,
      dinnerTime: existing?.dinnerTime || null,
      dinnerNote: existing?.dinnerNote || null,
      dinnerPrice: existing?.dinnerPrice ?? null,
      version: existing?.version ?? 1,
      _pendingSync: true,
    };
    const nowTime = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
    if (meal === 'LUNCH') {
      const val = body.received != null ? body.received : !next.lunchReceived;
      next.lunchReceived = val;
      next.lunchTime = val ? body.time || next.lunchTime || nowTime : null;
      next.lunchNote = val ? (body.note !== undefined ? body.note : next.lunchNote) : null;
      next.lunchPrice = val ? (body.price != null ? Number(body.price) : next.lunchPrice ?? defaultRate) : null;
    } else {
      const val = body.received != null ? body.received : !next.dinnerReceived;
      next.dinnerReceived = val;
      next.dinnerTime = val ? body.time || next.dinnerTime || nowTime : null;
      next.dinnerNote = val ? (body.note !== undefined ? body.note : next.dinnerNote) : null;
      next.dinnerPrice = val ? (body.price != null ? Number(body.price) : next.dinnerPrice ?? defaultRate) : null;
    }

    await MutationQueue.enqueueAndApply({
      userId,
      module: 'TIFFIN_ENTRY',
      operationType: existing ? 'UPDATE' : 'CREATE',
      recordId: id,
      expectedVersion: existing?.version ?? null,
      payload: { ...body, entryDate },
      localApply: (t) => t.put(next),
    });
    return { status: 200, data: { date: entryDate, ...next } };
  }

  // 6. Daily Logs
  if (method === 'POST' && path === '/api/v1/logs') {
    const tempId = generateTempId();
    const record = {
      id: tempId,
      userId,
      logDate: body.logDate || getTodayIst(),
      tag: body.tag || 'WORK',
      summary: String(body.summary).trim(),
      timeSlot: body.timeSlot || null,
      createdAt: new Date().toISOString(),
      version: 1,
      _pendingSync: true,
    };
    await MutationQueue.enqueueAndApply({
      userId,
      module: 'DAILY_LOG',
      operationType: 'CREATE',
      recordId: tempId,
      payload: record,
      localApply: (t) => t.put(record),
    });
    return { status: 201, data: record };
  }
  if ((match = path.match(/^\/api\/v1\/logs\/(-?\d+)$/))) {
    const id = Number(match[1]);
    const existing = await db.dailyLogs.get([userId, id]);
    if (method === 'PUT' && existing) {
      const updated = { ...existing, ...body, _pendingSync: true };
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'DAILY_LOG',
        operationType: 'UPDATE',
        recordId: id,
        expectedVersion: existing.version ?? 1,
        payload: updated,
        localApply: (t) => t.put(updated),
      });
      return { status: 200, data: updated };
    }
    if (method === 'DELETE' && existing) {
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'DAILY_LOG',
        operationType: 'DELETE',
        recordId: id,
        expectedVersion: existing.version ?? 1,
        localApply: (t) => t.delete([userId, id]),
      });
      return { status: 204, data: null };
    }
  }

  // 7. Targets & Completions
  if (method === 'POST' && path === '/api/v1/targets') {
    const tempId = generateTempId();
    const record = {
      id: tempId,
      userId,
      title: String(body.title).trim(),
      category: body.category ? String(body.category).trim() : null,
      frequency: body.frequency || 'DAILY',
      daysOfWeek: body.daysOfWeek || 'MON,TUE,WED,THU,FRI,SAT,SUN',
      targetDate: body.targetDate || getTodayIst(),
      isActive: true,
      sortOrder: Number(body.sortOrder || 0),
      createdAt: new Date().toISOString(),
      version: 1,
      _pendingSync: true,
    };
    await MutationQueue.enqueueAndApply({
      userId,
      module: 'DAILY_TARGET',
      operationType: 'CREATE',
      recordId: tempId,
      payload: record,
      localApply: (t) => t.put(record),
    });
    return { status: 201, data: record };
  }
  if (method === 'PUT' && (match = path.match(/^\/api\/v1\/targets\/(-?\d+)\/toggle$/))) {
    const targetId = Number(match[1]);
    const completedDate = params.date || getTodayIst();
    const existing = await db.targetCompletions
      .where('[userId+targetId+completedDate]')
      .equals([userId, targetId, completedDate])
      .first();
    const id = existing ? existing.id : generateTempId();
    const nextState = existing ? !existing.isCompleted : true;
    const record = {
      id,
      targetId,
      userId,
      completedDate,
      isCompleted: nextState,
      updatedAt: new Date().toISOString(),
      version: existing?.version ?? 1,
      _pendingSync: true,
    };
    await MutationQueue.enqueueAndApply({
      userId,
      module: 'TARGET_COMPLETION',
      operationType: existing ? 'UPDATE' : 'CREATE',
      recordId: id,
      expectedVersion: existing?.version ?? null,
      payload: { targetId, completedDate, isCompleted: nextState },
      localApply: (t) => t.put(record),
    });
    const target = await db.dailyTargets.get([userId, targetId]);
    return { status: 200, data: { ...target, completed: nextState } };
  }
  if (method === 'PATCH' && (match = path.match(/^\/api\/v1\/targets\/(-?\d+)\/archive$/))) {
    const id = Number(match[1]);
    const existing = await db.dailyTargets.get([userId, id]);
    if (existing) {
      const updated = { ...existing, isActive: !existing.isActive, _pendingSync: true };
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'DAILY_TARGET',
        operationType: 'UPDATE',
        recordId: id,
        expectedVersion: existing.version ?? 1,
        payload: { action: 'ARCHIVE' },
        localApply: (t) => t.put(updated),
      });
      return { status: 200, data: updated };
    }
  }
  if ((match = path.match(/^\/api\/v1\/targets\/(-?\d+)$/))) {
    const id = Number(match[1]);
    const existing = await db.dailyTargets.get([userId, id]);
    if (method === 'PUT' && existing) {
      const updated = { ...existing, ...body, _pendingSync: true };
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'DAILY_TARGET',
        operationType: 'UPDATE',
        recordId: id,
        expectedVersion: existing.version ?? 1,
        payload: updated,
        localApply: (t) => t.put(updated),
      });
      return { status: 200, data: updated };
    }
    if (method === 'DELETE' && existing) {
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'DAILY_TARGET',
        operationType: 'DELETE',
        recordId: id,
        expectedVersion: existing.version ?? 1,
        localApply: (t) => t.delete([userId, id]),
      });
      return { status: 204, data: null };
    }
  }

  // 8. Weekly Learning
  if (method === 'POST' && path === '/api/v1/learning') {
    const tempId = generateTempId();
    const record = {
      id: tempId,
      userId,
      weekStartDate: toWeekMonday(body.weekStartDate || getTodayIst()),
      title: String(body.title).trim(),
      itemType: body.itemType || 'BOOK',
      unitLabel: body.unitLabel || 'units',
      targetUnits: Number(body.targetUnits || 1),
      completedUnits: 0,
      status: 'IN_PROGRESS',
      notes: body.notes || null,
      updatedAt: new Date().toISOString(),
      version: 1,
      _pendingSync: true,
    };
    await MutationQueue.enqueueAndApply({
      userId,
      module: 'WEEKLY_LEARNING',
      operationType: 'CREATE',
      recordId: tempId,
      payload: record,
      localApply: (t) => t.put(record),
    });
    return { status: 201, data: { ...record, progressPct: 0 } };
  }
  if (method === 'PATCH' && (match = path.match(/^\/api\/v1\/learning\/(-?\d+)\/progress$/))) {
    const id = Number(match[1]);
    const existing = await db.weeklyLearning.get([userId, id]);
    if (existing) {
      const nextCompleted =
        body.delta != null
          ? Math.max(0, existing.completedUnits + Number(body.delta))
          : body.completedUnits != null
          ? Math.max(0, Number(body.completedUnits))
          : existing.completedUnits;
      const nextStatus =
        body.status || (nextCompleted >= existing.targetUnits ? 'DONE' : existing.status);
      const updated = {
        ...existing,
        completedUnits: nextCompleted,
        status: nextStatus,
        notes: body.notes !== undefined ? body.notes : existing.notes,
        updatedAt: new Date().toISOString(),
        _pendingSync: true,
      };
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'WEEKLY_LEARNING',
        operationType: 'UPDATE',
        recordId: id,
        expectedVersion: existing.version ?? 1,
        payload: { ...body },
        localApply: (t) => t.put(updated),
      });
      return { status: 200, data: updated };
    }
  }
  if (method === 'DELETE' && (match = path.match(/^\/api\/v1\/learning\/(-?\d+)$/))) {
    const id = Number(match[1]);
    const existing = await db.weeklyLearning.get([userId, id]);
    await MutationQueue.enqueueAndApply({
      userId,
      module: 'WEEKLY_LEARNING',
      operationType: 'DELETE',
      recordId: id,
      expectedVersion: existing?.version ?? 1,
      localApply: (t) => t.delete([userId, id]),
    });
    return { status: 204, data: null };
  }

  // 9. Dues & Repayments
  if (method === 'POST' && path === '/api/v1/dues') {
    const tempId = generateTempId();
    const record = {
      id: tempId,
      userId,
      type: body.type,
      personName: String(body.personName).trim(),
      amount: Number(body.amount),
      transactionDate: body.transactionDate || getTodayIst(),
      dueDate: body.dueDate || null,
      paymentMode: body.paymentMode || 'UPI',
      description: body.description ? String(body.description).trim() : null,
      createdAt: new Date().toISOString(),
      version: 1,
      _pendingSync: true,
    };
    await MutationQueue.enqueueAndApply({
      userId,
      module: 'DUE_ENTRY',
      operationType: 'CREATE',
      recordId: tempId,
      payload: record,
      localApply: (t) => t.put(record),
    });
    return { status: 201, data: record };
  }
  if (method === 'POST' && (match = path.match(/^\/api\/v1\/dues\/(-?\d+)\/(repayments|add-amount|settle)$/))) {
    const dueId = Number(match[1]);
    const actionKind = match[2];
    const due = await db.dues.get([userId, dueId]);
    if (due) {
      const tempRepId = generateTempId();
      if (actionKind === 'add-amount') {
        const amt = Number(body.amount);
        const rep = {
          id: tempRepId,
          dueId,
          userId,
          amount: amt,
          repaymentDate: body.repaymentDate || getTodayIst(),
          paymentMode: body.paymentMode || due.paymentMode,
          note: body.note || null,
          recordType: 'ADDITION',
          createdAt: new Date().toISOString(),
          version: 1,
          _pendingSync: true,
        };
        await db.dues.put({ ...due, amount: Number(due.amount) + amt, _pendingSync: true });
        await MutationQueue.enqueueAndApply({
          userId,
          module: 'DUE_REPAYMENT',
          operationType: 'CREATE',
          recordId: tempRepId,
          payload: rep,
          localApply: (t) => t.put(rep),
        });
        return { status: 201, data: rep };
      } else {
        const existingReps = await db.dueRepayments.where('userId').equals(userId).and((r) => r.dueId === dueId).toArray();
        const paid = existingReps.filter((r) => r.recordType !== 'ADDITION').reduce((s, r) => s + Number(r.amount), 0);
        const remaining = Math.max(0, Number(due.amount) - paid);
        const amt = actionKind === 'settle' ? remaining : Number(body.amount);
        if (actionKind === 'repayments' && amt > remaining) {
          throw { isAxiosError: true, response: { status: 400, data: { detail: `Repayment exceeds remaining balance of ₹${remaining}` } } };
        }
        if (actionKind === 'settle' && remaining <= 0) {
          throw { isAxiosError: true, response: { status: 400, data: { detail: 'This due entry is already settled' } } };
        }
        const rep = {
          id: tempRepId,
          dueId,
          userId,
          amount: amt,
          repaymentDate: body.repaymentDate || getTodayIst(),
          paymentMode: params.paymentMode || body.paymentMode || due.paymentMode,
          note: actionKind === 'settle' ? 'Full settlement' : body.note || null,
          recordType: 'REPAYMENT',
          action: actionKind === 'settle' ? 'SETTLE_FULL' : undefined,
          createdAt: new Date().toISOString(),
          version: 1,
          _pendingSync: true,
        };
        await MutationQueue.enqueueAndApply({
          userId,
          module: 'DUE_REPAYMENT',
          operationType: 'CREATE',
          recordId: tempRepId,
          payload: rep,
          localApply: (t) => t.put(rep),
        });
        return { status: 200, data: rep };
      }
    }
  }
  if ((match = path.match(/^\/api\/v1\/dues\/(-?\d+)$/))) {
    const id = Number(match[1]);
    const existing = await db.dues.get([userId, id]);
    if (method === 'PUT' && existing) {
      const updated = { ...existing, ...body, _pendingSync: true };
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'DUE_ENTRY',
        operationType: 'UPDATE',
        recordId: id,
        expectedVersion: existing.version ?? 1,
        payload: updated,
        localApply: (t) => t.put(updated),
      });
      return { status: 200, data: updated };
    }
    if (method === 'DELETE' && existing) {
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'DUE_ENTRY',
        operationType: 'DELETE',
        recordId: id,
        expectedVersion: existing.version ?? 1,
        localApply: (t) => t.delete([userId, id]),
      });
      return { status: 204, data: null };
    }
  }
  if (method === 'DELETE' && (match = path.match(/^\/api\/v1\/dues\/repayments\/(-?\d+)$/))) {
    const id = Number(match[1]);
    const existing = await db.dueRepayments.get([userId, id]);
    if (existing) {
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'DUE_REPAYMENT',
        operationType: 'DELETE',
        recordId: id,
        expectedVersion: existing.version ?? 1,
        localApply: (t) => t.delete([userId, id]),
      });
      return { status: 200, data: {} };
    }
  }

  // 10. EMI Plans & Payments
  if (method === 'POST' && path === '/api/v1/dues/emis') {
    const tempId = generateTempId();
    const record = {
      id: tempId,
      userId,
      title: String(body.title).trim(),
      monthlyAmount: Number(body.monthlyAmount),
      startMonth: body.startMonth,
      totalMonths: Number(body.totalMonths),
      dueDay: Number(body.dueDay || 5),
      paymentMode: body.paymentMode || 'UPI',
      description: body.description || null,
      createdAt: new Date().toISOString(),
      version: 1,
      _pendingSync: true,
    };
    await MutationQueue.enqueueAndApply({
      userId,
      module: 'EMI_PLAN',
      operationType: 'CREATE',
      recordId: tempId,
      payload: record,
      localApply: (t) => t.put(record),
    });
    return { status: 201, data: record };
  }
  if (method === 'POST' && (match = path.match(/^\/api\/v1\/dues\/emis\/(-?\d+)\/(pay|unpay)$/))) {
    const emiId = Number(match[1]);
    const act = match[2];
    const paidMonth = params.month || getCurrentYearMonthIst();
    const plan = await db.emiPlans.get([userId, emiId]);
    const existing = await db.emiPayments
      .where('userId')
      .equals(userId)
      .and((p) => p.emiId === emiId && p.paidMonth === paidMonth)
      .first();

    if (act === 'pay' && plan && !existing) {
      const tempId = generateTempId();
      const record = {
        id: tempId,
        emiId,
        userId,
        paidMonth,
        paidDate: getTodayIst(),
        amount: plan.monthlyAmount,
        createdAt: new Date().toISOString(),
        version: 1,
        _pendingSync: true,
      };
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'EMI_PAYMENT',
        operationType: 'CREATE',
        recordId: tempId,
        payload: { emiId, paidMonth },
        localApply: (t) => t.put(record),
      });
      return { status: 200, data: record };
    }
    if (act === 'unpay' && existing) {
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'EMI_PAYMENT',
        operationType: 'DELETE',
        recordId: existing.id,
        expectedVersion: existing.version ?? 1,
        payload: { emiId, paidMonth },
        localApply: (t) => t.delete([userId, existing.id]),
      });
      return { status: 200, data: {} };
    }
  }
  if ((match = path.match(/^\/api\/v1\/dues\/emis\/(-?\d+)$/))) {
    const id = Number(match[1]);
    const existing = await db.emiPlans.get([userId, id]);
    if (method === 'PUT' && existing) {
      const updated = { ...existing, ...body, _pendingSync: true };
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'EMI_PLAN',
        operationType: 'UPDATE',
        recordId: id,
        expectedVersion: existing.version ?? 1,
        payload: updated,
        localApply: (t) => t.put(updated),
      });
      return { status: 200, data: updated };
    }
    if (method === 'DELETE' && existing) {
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'EMI_PLAN',
        operationType: 'DELETE',
        recordId: id,
        expectedVersion: existing.version ?? 1,
        localApply: (t) => t.delete([userId, id]),
      });
      return { status: 204, data: null };
    }
  }

  // 11. Savings Goals & Transactions
  if (method === 'POST' && path === '/api/v1/savings-goals') {
    const tempId = generateTempId();
    const record = {
      id: tempId,
      userId,
      name: String(body.name).trim(),
      targetAmount: Number(body.targetAmount),
      deadline: body.deadline || null,
      category: String(body.category || 'OTHER').trim().toUpperCase(),
      description: body.description || null,
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      version: 1,
      _pendingSync: true,
    };
    await MutationQueue.enqueueAndApply({
      userId,
      module: 'SAVINGS_GOAL',
      operationType: 'CREATE',
      recordId: tempId,
      payload: record,
      localApply: (t) => t.put(record),
    });
    return { status: 201, data: record };
  }
  if (method === 'PATCH' && (match = path.match(/^\/api\/v1\/savings-goals\/(-?\d+)\/archive$/))) {
    const id = Number(match[1]);
    const existing = await db.savingsGoals.get([userId, id]);
    if (existing) {
      const updated = {
        ...existing,
        status: existing.status === 'ARCHIVED' ? 'ACTIVE' : 'ARCHIVED',
        _pendingSync: true,
      };
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'SAVINGS_GOAL',
        operationType: 'UPDATE',
        recordId: id,
        expectedVersion: existing.version ?? 1,
        payload: { action: 'ARCHIVE' },
        localApply: (t) => t.put(updated),
      });
      return { status: 200, data: updated };
    }
  }
  if (method === 'POST' && (match = path.match(/^\/api\/v1\/savings-goals\/(-?\d+)\/(contributions|withdrawals)$/))) {
    const goalId = Number(match[1]);
    const txType = match[2] === 'withdrawals' ? 'WITHDRAWAL' : 'CONTRIBUTION';
    const goal = await db.savingsGoals.get([userId, goalId]);
    if (goal?.status === 'ARCHIVED') {
      throw { isAxiosError: true, response: { status: 400, data: { detail: 'Unarchive the goal before recording savings activity' } } };
    }
    if (txType === 'WITHDRAWAL') {
      const txs = await db.savingsTransactions.where('userId').equals(userId).and((t) => t.goalId === goalId).toArray();
      const saved = txs.reduce((s, t) => s + (t.type === 'CONTRIBUTION' ? Number(t.amount) : -Number(t.amount)), 0);
      if (Number(body.amount) > saved) {
        throw { isAxiosError: true, response: { status: 400, data: { detail: `Withdrawal exceeds current saved balance of ₹${saved}` } } };
      }
    }
    const tempId = generateTempId();
    const record = {
      id: tempId,
      goalId,
      userId,
      type: txType,
      amount: Number(body.amount),
      transactionDate: body.transactionDate || getTodayIst(),
      paymentMode: body.paymentMode || 'UPI',
      note: body.note || null,
      createdAt: new Date().toISOString(),
      version: 1,
      _pendingSync: true,
    };
    await MutationQueue.enqueueAndApply({
      userId,
      module: 'SAVINGS_TRANSACTION',
      operationType: 'CREATE',
      recordId: tempId,
      payload: record,
      localApply: (t) => t.put(record),
    });
    return { status: 201, data: record };
  }
  if ((match = path.match(/^\/api\/v1\/savings-goals\/(-?\d+)$/))) {
    const id = Number(match[1]);
    const existing = await db.savingsGoals.get([userId, id]);
    if (method === 'PUT' && existing) {
      const updated = { ...existing, ...body, _pendingSync: true };
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'SAVINGS_GOAL',
        operationType: 'UPDATE',
        recordId: id,
        expectedVersion: existing.version ?? 1,
        payload: updated,
        localApply: (t) => t.put(updated),
      });
      return { status: 200, data: updated };
    }
    if (method === 'DELETE' && existing) {
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'SAVINGS_GOAL',
        operationType: 'DELETE',
        recordId: id,
        expectedVersion: existing.version ?? 1,
        localApply: (t) => t.delete([userId, id]),
      });
      return { status: 204, data: null };
    }
  }
  if ((match = path.match(/^\/api\/v1\/savings-goals\/transactions\/(-?\d+)$/))) {
    const id = Number(match[1]);
    const existing = await db.savingsTransactions.get([userId, id]);
    if (method === 'PUT' && existing) {
      const updated = { ...existing, ...body, _pendingSync: true };
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'SAVINGS_TRANSACTION',
        operationType: 'UPDATE',
        recordId: id,
        expectedVersion: existing.version ?? 1,
        payload: updated,
        localApply: (t) => t.put(updated),
      });
      return { status: 200, data: updated };
    }
    if (method === 'DELETE' && existing) {
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'SAVINGS_TRANSACTION',
        operationType: 'DELETE',
        recordId: id,
        expectedVersion: existing.version ?? 1,
        localApply: (t) => t.delete([userId, id]),
      });
      return { status: 200, data: {} };
    }
  }

  // 12. Weekly Review Reflection
  if (method === 'PUT' && path === '/api/v1/weekly-review/reflection') {
    const weekStartDate = toWeekMonday(body.weekStartDate || getTodayIst());
    const existing = await db.weeklyReviews.where('[userId+weekStartDate]').equals([userId, weekStartDate]).first();
    const id = existing ? existing.id : generateTempId();
    const record = {
      id,
      userId,
      weekStartDate,
      wentWell: body.wentWell || null,
      lessonsLearned: body.lessonsLearned || null,
      challenges: body.challenges || null,
      improvements: body.improvements || null,
      nextWeekPriorities: body.nextWeekPriorities || null,
      personalNotes: body.personalNotes || null,
      satisfactionRating: body.satisfactionRating ?? null,
      updatedAt: new Date().toISOString(),
      version: existing?.version ?? 1,
      _pendingSync: true,
    };
    await MutationQueue.enqueueAndApply({
      userId,
      module: 'WEEKLY_REVIEW',
      operationType: existing ? 'UPDATE' : 'CREATE',
      recordId: id,
      expectedVersion: existing?.version ?? null,
      payload: record,
      localApply: (t) => t.put(record),
    });
    return { status: 200, data: record };
  }

  // 13. Personal Calendar Events
  if (method === 'POST' && path === '/api/v1/calendar/events') {
    const tempId = generateTempId();
    const record = {
      id: tempId,
      userId,
      title: String(body.title).trim(),
      description: body.description || null,
      startDate: body.startDate,
      startTime: body.startTime || null,
      endDate: body.endDate || body.startDate,
      endTime: body.endTime || null,
      category: body.category || 'PERSONAL',
      completed: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      version: 1,
      _pendingSync: true,
    };
    await MutationQueue.enqueueAndApply({
      userId,
      module: 'CALENDAR_EVENT',
      operationType: 'CREATE',
      recordId: tempId,
      payload: record,
      localApply: (t) => t.put(record),
    });
    return { status: 201, data: record };
  }
  if (method === 'PATCH' && (match = path.match(/^\/api\/v1\/calendar\/events\/(-?\d+)\/toggle$/))) {
    const id = Number(match[1]);
    const existing = await db.calendarEvents.get([userId, id]);
    if (existing) {
      const updated = { ...existing, completed: !existing.completed, _pendingSync: true };
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'CALENDAR_EVENT',
        operationType: 'UPDATE',
        recordId: id,
        expectedVersion: existing.version ?? 1,
        payload: { action: 'TOGGLE' },
        localApply: (t) => t.put(updated),
      });
      return { status: 200, data: updated };
    }
  }
  if ((match = path.match(/^\/api\/v1\/calendar\/events\/(-?\d+)$/))) {
    const id = Number(match[1]);
    const existing = await db.calendarEvents.get([userId, id]);
    if (method === 'PUT' && existing) {
      const updated = { ...existing, ...body, _pendingSync: true };
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'CALENDAR_EVENT',
        operationType: 'UPDATE',
        recordId: id,
        expectedVersion: existing.version ?? 1,
        payload: updated,
        localApply: (t) => t.put(updated),
      });
      return { status: 200, data: updated };
    }
    if (method === 'DELETE' && existing) {
      await MutationQueue.enqueueAndApply({
        userId,
        module: 'CALENDAR_EVENT',
        operationType: 'DELETE',
        recordId: id,
        expectedVersion: existing.version ?? 1,
        localApply: (t) => t.delete([userId, id]),
      });
      return { status: 204, data: null };
    }
  }

  return null;
}
