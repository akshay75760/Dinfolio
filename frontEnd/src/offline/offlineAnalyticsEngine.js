import { db } from './db';

const DEFAULT_CATEGORIES = ['FOOD', 'TRAVEL', 'BILLS', 'SHOPPING', 'HEALTH', 'OTHER'];

export function getTodayIst() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function getCurrentYearMonthIst() {
  return getTodayIst().slice(0, 7);
}

export function parseUtcDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatIsoUtc(dt) {
  return dt.toISOString().slice(0, 10);
}

export function shiftDays(dateStr, delta) {
  const dt = parseUtcDate(dateStr);
  dt.setUTCDate(dt.getUTCDate() + delta);
  return formatIsoUtc(dt);
}

export function toWeekMonday(dateStr) {
  const dt = parseUtcDate(dateStr);
  const dow = dt.getUTCDay();
  const diff = dow === 0 ? -6 : 1 - dow;
  dt.setUTCDate(dt.getUTCDate() + diff);
  return formatIsoUtc(dt);
}

export function getMonthBounds(ymStr) {
  const ym = ymStr || getCurrentYearMonthIst();
  const [y, m] = ym.split('-').map(Number);
  const start = `${ym}-01`;
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const end = `${ym}-${String(lastDay).padStart(2, '0')}`;
  return { ym, year: y, month: m, daysInMonth: lastDay, start, end };
}

export function shiftYearMonth(ymStr, deltaMonths) {
  const [y, m] = ymStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function round1(val) {
  return Math.round(val * 10) / 10;
}

export function round2(val) {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function isTargetScheduledFor(target, dateStr) {
  if (!target.isActive) return false;
  const freq = target.frequency || 'DAILY';
  if (freq === 'DAILY') return true;
  if (freq === 'ONCE') {
    const td = target.targetDate || (target.createdAt ? target.createdAt.slice(0, 10) : dateStr);
    return dateStr === td;
  }
  if (freq === 'SPECIFIC_DAYS') {
    const dt = parseUtcDate(dateStr);
    const names = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const short = names[dt.getUTCDay()];
    const days = String(target.daysOfWeek || '').toUpperCase();
    return days.includes(short);
  }
  return true;
}

function daysBetween(startStr, endStr) {
  return Math.round((parseUtcDate(endStr) - parseUtcDate(startStr)) / 86400000);
}

function formatMoney(n) {
  return `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

async function isHistoricalSynced(userId) {
  const row = await db.syncMeta.get([userId, 'historicalComplete']);
  return !!(row && row.value);
}

export const offlineAnalyticsEngine = {
  async getExpenseCategories(userId) {
    const rows = await db.expenseCategories.where('userId').equals(userId).sortBy('name');
    const custom = rows.map((r) => ({ id: r.id, name: r.name }));
    const all = [...DEFAULT_CATEGORIES];
    for (const c of custom) {
      if (!all.includes(c.name)) all.push(c.name);
    }
    return { defaults: DEFAULT_CATEGORIES, custom, all };
  },

  async getExpenses(userId, { month, category, paymentMode } = {}) {
    const bounds = getMonthBounds(month);
    const today = getTodayIst();
    const weekStart = toWeekMonday(today);
    const weekEnd = shiftDays(weekStart, 6);
    const normCat = category && category !== 'ALL' ? category.trim().toUpperCase() : null;

    const queryStart = weekStart < bounds.start ? weekStart : bounds.start;
    const queryEnd = weekEnd > bounds.end ? weekEnd : bounds.end;

    const rows = await db.expenses
      .where('[userId+spentDate]')
      .between([userId, queryStart], [userId, queryEnd], true, true)
      .toArray();

    rows.sort((a, b) => (b.spentDate !== a.spentDate ? b.spentDate.localeCompare(a.spentDate) : b.id - a.id));

    let overallMonthTotal = 0;
    let monthTotal = 0;
    let todayTotal = 0;
    let weekTotal = 0;
    const items = [];

    for (const e of rows) {
      const amt = Number(e.amount || 0);
      const inMonth = e.spentDate >= bounds.start && e.spentDate <= bounds.end;
      if (inMonth) overallMonthTotal += amt;

      const catMatch = !normCat || e.category === normCat;
      const modeMatch = !paymentMode || e.paymentMode === paymentMode;

      if (catMatch) {
        if (inMonth) monthTotal += amt;
        if (e.spentDate === today) todayTotal += amt;
        if (e.spentDate >= weekStart && e.spentDate <= weekEnd) weekTotal += amt;
      }
      if (inMonth && catMatch && modeMatch) {
        items.push({ ...e });
      }
    }

    const budgetRow = await db.monthlyBudgets.where('[userId+budgetMonth]').equals([userId, bounds.ym]).first();
    const monthlyBudget = Number(budgetRow?.amount || 0);
    const budgetUsedPct = monthlyBudget > 0 ? round2((overallMonthTotal / monthlyBudget) * 100) : 0;

    return {
      todayTotal: round2(todayTotal),
      weekTotal: round2(weekTotal),
      monthTotal: round2(monthTotal),
      overallMonthTotal: round2(overallMonthTotal),
      monthlyBudget: round2(monthlyBudget),
      budgetUsedPct,
      items,
    };
  },

  async getRecurringBills(userId, month) {
    const targetMonth = getMonthBounds(month).ym;
    const bills = await db.recurringBills.where('userId').equals(userId).sortBy('dueDay');
    return bills.map((b) => ({
      id: b.id,
      title: b.title,
      amount: b.amount,
      category: b.category,
      paymentMode: b.paymentMode,
      dueDay: b.dueDay,
      lastLoggedMonth: b.lastLoggedMonth,
      loggedForMonth: targetMonth === b.lastLoggedMonth,
    }));
  },

  async getMonthlyTiffin(userId, month) {
    const bounds = getMonthBounds(month);
    const entries = await db.tiffinEntries
      .where('[userId+entryDate]')
      .between([userId, bounds.start], [userId, bounds.end], true, true)
      .toArray();
    const map = Object.fromEntries(entries.map((e) => [e.entryDate, e]));
    const pref = await db.userPreferences.get([userId, userId]);
    const mealRate = Number(pref?.tiffinRate ?? 70);

    const days = [];
    let totalLunch = 0;
    let totalDinner = 0;
    let daysWithMeals = 0;
    let estimatedBill = 0;

    for (let d = 1; d <= bounds.daysInMonth; d++) {
      const dateStr = `${bounds.ym}-${String(d).padStart(2, '0')}`;
      const e = map[dateStr];
      const lunch = !!(e && e.lunchReceived);
      const dinner = !!(e && e.dinnerReceived);
      const lunchPrice = lunch ? Number(e.lunchPrice ?? mealRate) : null;
      const dinnerPrice = dinner ? Number(e.dinnerPrice ?? mealRate) : null;
      if (lunch) {
        totalLunch++;
        estimatedBill += lunchPrice;
      }
      if (dinner) {
        totalDinner++;
        estimatedBill += dinnerPrice;
      }
      if (lunch || dinner) daysWithMeals++;

      days.push({
        date: dateStr,
        lunchReceived: lunch,
        lunchTime: e?.lunchTime || null,
        lunchNote: e?.lunchNote || null,
        lunchPrice,
        dinnerReceived: dinner,
        dinnerTime: e?.dinnerTime || null,
        dinnerNote: e?.dinnerNote || null,
        dinnerPrice,
      });
    }

    return {
      month: bounds.ym,
      totalLunch,
      totalDinner,
      totalMeals: totalLunch + totalDinner,
      daysWithMeals,
      mealRate,
      estimatedBill: round2(estimatedBill),
      days,
    };
  },

  async getDailyLogs(userId, date) {
    const queryDate = date || getTodayIst();
    const rows = await db.dailyLogs.where('[userId+logDate]').equals([userId, queryDate]).toArray();
    rows.sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')) || a.id - b.id);
    return rows;
  },

  async getAllTargets(userId, includeArchived = true) {
    const rows = await db.dailyTargets.where('userId').equals(userId).toArray();
    rows.sort((a, b) => (Number(b.isActive) - Number(a.isActive)) || (a.sortOrder - b.sortOrder) || (a.id - b.id));
    return includeArchived ? rows : rows.filter((t) => t.isActive);
  },

  async getTodayTargets(userId, date) {
    const queryDate = date || getTodayIst();
    const activeTargets = (await this.getAllTargets(userId, false));
    const scheduled = activeTargets.filter((t) => isTargetScheduledFor(t, queryDate));

    const completions = await db.targetCompletions.where('[userId+completedDate]').equals([userId, queryDate]).toArray();
    const completedSet = new Set(completions.filter((c) => c.isCompleted).map((c) => c.targetId));

    const items = scheduled.map((t) => ({
      id: t.id,
      title: t.title,
      category: t.category,
      completed: completedSet.has(t.id),
      sortOrder: t.sortOrder,
      frequency: t.frequency,
      daysOfWeek: t.daysOfWeek,
    }));
    const completedCount = items.filter((i) => i.completed).length;
    const totalCount = items.length;
    const scorePct = totalCount > 0 ? round1((completedCount / totalCount) * 100) : 0;

    // Approximate streak from local 60+ day completion history
    const allComps = await db.targetCompletions.where('userId').equals(userId).toArray();
    const countByDate = {};
    for (const c of allComps) {
      if (c.isCompleted) {
        countByDate[c.completedDate] = (countByDate[c.completedDate] || 0) + 1;
      }
    }
    let currentStreak = 0;
    for (let i = 0; i < 60; i++) {
      const d = shiftDays(queryDate, -i);
      const schedCount = activeTargets.filter((t) => isTargetScheduledFor(t, d)).length;
      if (schedCount === 0) continue;
      if ((countByDate[d] || 0) > 0) currentStreak++;
      else if (i > 0) break;
    }

    return {
      date: queryDate,
      completedCount,
      totalCount,
      scorePct,
      currentStreak,
      bestStreak: currentStreak,
      items,
    };
  },

  async getWeeklyLearning(userId, weekStartInput) {
    const weekMonday = toWeekMonday(weekStartInput || getTodayIst());
    const items = await db.weeklyLearning.where('[userId+weekStartDate]').equals([userId, weekMonday]).toArray();
    items.sort((a, b) => String(a.status).localeCompare(String(b.status)) || a.id - b.id);

    let planned = 0;
    let done = 0;
    const dtos = items.map((i) => {
      planned += Number(i.targetUnits || 0);
      done += Number(i.completedUnits || 0);
      const progressPct = i.targetUnits > 0 ? Math.min(100, round1((i.completedUnits / i.targetUnits) * 100)) : 0;
      return { ...i, progressPct };
    });
    const overallCoveragePct = planned > 0 ? Math.min(100, round1((done / planned) * 100)) : 0;
    return { weekStartDate: weekMonday, overallCoveragePct, items: dtos };
  },

  async getDuesDashboard(userId) {
    const todayIst = getTodayIst();
    const entries = await db.dues.where('userId').equals(userId).toArray();
    entries.sort((a, b) => String(b.transactionDate).localeCompare(String(a.transactionDate)) || b.id - a.id);
    const reps = await db.dueRepayments.where('userId').equals(userId).toArray();
    const repByDue = {};
    for (const r of reps) {
      if (!repByDue[r.dueId]) repByDue[r.dueId] = [];
      repByDue[r.dueId].push(r);
    }

    let toPayTotal = 0;
    let toReceiveTotal = 0;
    let pendingCount = 0;
    let overdueCount = 0;

    const dtoList = entries.map((e) => {
      const list = (repByDue[e.id] || []).sort((a, b) =>
        String(b.repaymentDate).localeCompare(String(a.repaymentDate)) || b.id - a.id
      );
      const paidAmount = list
        .filter((r) => r.recordType !== 'ADDITION')
        .reduce((s, r) => s + Number(r.amount || 0), 0);
      const amt = Number(e.amount || 0);
      const remainingBalance = Math.max(0, round2(amt - paidAmount));
      const progressPct = amt > 0 ? Math.min(100, round1((paidAmount / amt) * 100)) : 0;

      let status = 'PENDING';
      if (remainingBalance <= 0) status = 'SETTLED';
      else if (e.dueDate && e.dueDate < todayIst) status = 'OVERDUE';
      else if (paidAmount > 0) status = 'PARTIALLY_PAID';

      if (status !== 'SETTLED') {
        pendingCount++;
        if (status === 'OVERDUE') overdueCount++;
        if (e.type === 'TO_PAY') toPayTotal += remainingBalance;
        else toReceiveTotal += remainingBalance;
      }

      return {
        ...e,
        paidAmount: round2(paidAmount),
        remainingBalance,
        progressPct,
        status,
        repayments: list,
      };
    });

    return {
      toPayTotal: round2(toPayTotal),
      toReceiveTotal: round2(toReceiveTotal),
      netBalance: round2(toReceiveTotal - toPayTotal),
      pendingCount,
      overdueCount,
      dues: dtoList,
      entries: dtoList,
    };
  },

  async getEmiDashboard(userId) {
    const todayIst = getTodayIst();
    const currentYm = todayIst.slice(0, 7);
    const todayDay = Number(todayIst.slice(8, 10));

    const plans = await db.emiPlans.where('userId').equals(userId).toArray();
    plans.sort((a, b) => String(b.startMonth).localeCompare(String(a.startMonth)) || b.id - a.id);
    const payments = await db.emiPayments.where('userId').equals(userId).toArray();

    const payMap = {};
    for (const p of payments) {
      if (!payMap[p.emiId]) payMap[p.emiId] = {};
      payMap[p.emiId][p.paidMonth] = p;
    }

    let monthlyEmiTotal = 0;
    let totalRemainingBalance = 0;
    let overdueEmiAmount = 0;
    let activeEmiCount = 0;
    let overdueEmiCount = 0;

    const emis = plans.map((plan) => {
      const pMap = payMap[plan.id] || {};
      const months = [];
      let paidCount = 0;
      let overdueMonthsCount = 0;
      let totalPaid = 0;

      for (let i = 0; i < plan.totalMonths; i++) {
        const mStr = shiftYearMonth(plan.startMonth, i);
        const pay = pMap[mStr];
        let status = 'UPCOMING';
        let paidDate = null;
        let amt = Number(plan.monthlyAmount || 0);

        if (pay) {
          status = 'SETTLED';
          paidDate = pay.paidDate;
          amt = Number(pay.amount || amt);
          paidCount++;
          totalPaid += amt;
        } else if (mStr < currentYm) {
          status = 'OVERDUE';
          overdueMonthsCount++;
        } else if (mStr === currentYm) {
          if (todayDay > (plan.dueDay || 5)) {
            status = 'OVERDUE';
            overdueMonthsCount++;
          } else {
            status = 'PENDING';
          }
        }
        months.push({ month: mStr, status, paidDate, amount: amt });
      }

      const endMonth = shiftYearMonth(plan.startMonth, plan.totalMonths - 1);
      const totalAmount = round2(Number(plan.monthlyAmount || 0) * plan.totalMonths);
      const totalRemainingAmount = Math.max(0, round2(totalAmount - totalPaid));
      const progressPct = plan.totalMonths > 0 ? round1((paidCount / plan.totalMonths) * 100) : 0;

      let currentStatus = 'PENDING';
      if (paidCount >= plan.totalMonths) currentStatus = 'COMPLETED';
      else if (overdueMonthsCount > 0) currentStatus = 'OVERDUE';
      else if (pMap[currentYm]) currentStatus = 'SETTLED';
      else if (plan.startMonth > currentYm) currentStatus = 'UPCOMING';

      if (currentStatus !== 'COMPLETED') {
        activeEmiCount++;
        totalRemainingBalance += totalRemainingAmount;
        if (overdueMonthsCount > 0) {
          overdueEmiCount++;
          overdueEmiAmount += Number(plan.monthlyAmount || 0) * overdueMonthsCount;
        }
        if (plan.startMonth <= currentYm && endMonth >= currentYm) {
          monthlyEmiTotal += Number(plan.monthlyAmount || 0);
        }
      }

      return {
        ...plan,
        endMonth,
        paidMonthsCount: paidCount,
        overdueMonthsCount,
        totalAmount,
        totalPaidAmount: round2(totalPaid),
        totalRemainingAmount,
        progressPct,
        currentStatus,
        months,
      };
    });

    return {
      monthlyEmiTotal: round2(monthlyEmiTotal),
      totalRemainingBalance: round2(totalRemainingBalance),
      activeEmiCount,
      overdueEmiCount,
      overdueEmiAmount: round2(overdueEmiAmount),
      emis,
    };
  },

  async getSavingsDashboard(userId) {
    const todayIst = getTodayIst();
    const goals = await db.savingsGoals.where('userId').equals(userId).toArray();
    goals.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')) || b.id - a.id);
    const txs = await db.savingsTransactions.where('userId').equals(userId).toArray();
    const txByGoal = {};
    for (const tx of txs) {
      if (!txByGoal[tx.goalId]) txByGoal[tx.goalId] = [];
      txByGoal[tx.goalId].push(tx);
    }

    let totalSaved = 0;
    let totalTarget = 0;
    let totalRemaining = 0;
    let activeCount = 0;
    let completedCount = 0;
    let archivedCount = 0;

    const goalDtos = goals.map((goal) => {
      const list = (txByGoal[goal.id] || []).sort((a, b) =>
        String(b.transactionDate).localeCompare(String(a.transactionDate)) || b.id - a.id
      );
      let contrib = 0;
      let withdraw = 0;
      for (const tx of list) {
        if (tx.type === 'CONTRIBUTION') contrib += Number(tx.amount || 0);
        else withdraw += Number(tx.amount || 0);
      }
      const savedAmount = Math.max(0, round2(contrib - withdraw));
      const targetAmount = Number(goal.targetAmount || 0);
      const remainingAmount = Math.max(0, round2(targetAmount - savedAmount));
      const progressPct = targetAmount > 0 ? Math.min(100, round1((savedAmount / targetAmount) * 100)) : 0;

      let status = goal.status;
      if (status !== 'ARCHIVED') {
        status = savedAmount >= targetAmount ? 'COMPLETED' : 'ACTIVE';
      }

      let daysRemaining = null;
      let overdue = false;
      let suggestedMonthlySaving = null;
      if (goal.deadline) {
        daysRemaining = daysBetween(todayIst, goal.deadline);
        overdue = status === 'ACTIVE' && remainingAmount > 0 && daysRemaining < 0;
        if (status === 'ACTIVE' && remainingAmount > 0 && daysRemaining >= 0) {
          const months = Math.max(1, Math.floor((daysRemaining + 29) / 30));
          suggestedMonthlySaving = round2(remainingAmount / months);
        }
      }

      if (status === 'ARCHIVED') archivedCount++;
      else {
        if (status === 'COMPLETED') completedCount++;
        else activeCount++;
        totalSaved += savedAmount;
        totalTarget += targetAmount;
        totalRemaining += remainingAmount;
      }

      return {
        ...goal,
        savedAmount,
        remainingAmount,
        progressPct,
        daysRemaining,
        overdue,
        suggestedMonthlySaving,
        status,
        totalContributions: round2(contrib),
        totalWithdrawals: round2(withdraw),
        transactions: list,
      };
    });

    const overallProgressPct = totalTarget > 0 ? Math.min(100, round1((totalSaved / totalTarget) * 100)) : 0;
    return {
      totalSaved: round2(totalSaved),
      totalTarget: round2(totalTarget),
      totalRemaining: round2(totalRemaining),
      overallProgressPct,
      activeCount,
      completedCount,
      archivedCount,
      goals: goalDtos,
    };
  },

  async getUnifiedCalendar(userId, startDateInput, endDateInput, filterTypes = null) {
    const todayIst = getTodayIst();
    const bounds = getMonthBounds(todayIst.slice(0, 7));
    const startDate = startDateInput || bounds.start;
    const endDate = endDateInput || bounds.end;
    const active = filterTypes && filterTypes.length ? new Set(filterTypes) : null;
    const want = (mod) => !active || active.has(mod);

    const events = [];

    if (want('RECURRING_BILL')) {
      const bills = await db.recurringBills.where('userId').equals(userId).toArray();
      const startYm = startDate.slice(0, 7);
      const endYm = endDate.slice(0, 7);
      const exps = await db.expenses
        .where('[userId+spentDate]')
        .between([userId, `${startYm}-01`], [userId, getMonthBounds(endYm).end], true, true)
        .toArray();

      let curYm = startYm;
      while (curYm <= endYm) {
        const mb = getMonthBounds(curYm);
        for (const bill of bills) {
          const day = Math.min(Math.max(1, bill.dueDay || 1), mb.daysInMonth);
          const dueDate = `${curYm}-${String(day).padStart(2, '0')}`;
          if (dueDate < startDate || dueDate > endDate) continue;
          const titleLower = String(bill.title || '').trim().toLowerCase();
          const paid =
            curYm === bill.lastLoggedMonth ||
            exps.some(
              (e) =>
                String(e.spentDate || '').startsWith(curYm) &&
                String(e.note || '').trim().toLowerCase() === `${titleLower} (recurring)`
            );
          const status = paid ? 'PAID' : dueDate < todayIst ? 'OVERDUE' : 'UPCOMING';
          events.push({
            eventId: `BILL-${bill.id}-${curYm}`,
            sourceId: bill.id,
            sourceModule: 'RECURRING_BILL',
            title: bill.title,
            description: `Monthly recurring bill (${bill.category})`,
            startDate: dueDate,
            startTime: null,
            endDate: dueDate,
            endTime: null,
            category: bill.category,
            status,
            completed: paid,
            amount: bill.amount,
            sourceRoute: '/expenses',
            actionType: paid ? 'NONE' : 'LOG_BILL',
            actionContext: curYm,
          });
        }
        curYm = shiftYearMonth(curYm, 1);
      }
    }

    if (want('EMI')) {
      const emiDash = await this.getEmiDashboard(userId);
      const startYm = startDate.slice(0, 7);
      const endYm = endDate.slice(0, 7);
      for (const emi of emiDash.emis) {
        for (const m of emi.months) {
          if (m.month < startYm || m.month > endYm) continue;
          const mb = getMonthBounds(m.month);
          const day = Math.min(Math.max(1, emi.dueDay || 5), mb.daysInMonth);
          const dueDate = `${m.month}-${String(day).padStart(2, '0')}`;
          if (dueDate < startDate || dueDate > endDate) continue;
          const paid = m.status === 'SETTLED';
          const status = paid ? 'PAID' : dueDate < todayIst ? 'OVERDUE' : 'UPCOMING';
          events.push({
            eventId: `EMI-${emi.id}-${m.month}`,
            sourceId: emi.id,
            sourceModule: 'EMI',
            title: `${emi.title} (EMI)`,
            description: emi.description || 'Monthly EMI installment',
            startDate: dueDate,
            startTime: null,
            endDate: dueDate,
            endTime: null,
            category: 'EMI',
            status,
            completed: paid,
            amount: emi.monthlyAmount,
            sourceRoute: '/dues',
            actionType: paid ? 'NONE' : 'PAY_EMI',
            actionContext: m.month,
          });
        }
      }
    }

    if (want('DUE')) {
      const duesDash = await this.getDuesDashboard(userId);
      for (const d of duesDash.dues) {
        if (!d.dueDate || d.dueDate < startDate || d.dueDate > endDate) continue;
        const settled = d.status === 'SETTLED';
        const status = settled ? 'PAID' : d.dueDate < todayIst ? 'OVERDUE' : 'UPCOMING';
        events.push({
          eventId: `DUE-${d.id}`,
          sourceId: d.id,
          sourceModule: 'DUE',
          title: `${d.type === 'TO_PAY' ? 'To Pay: ' : 'To Receive: '}${d.personName}`,
          description: d.description || 'Remaining balance',
          startDate: d.dueDate,
          startTime: null,
          endDate: d.dueDate,
          endTime: null,
          category: d.type,
          status,
          completed: settled,
          amount: settled ? d.amount : d.remainingBalance,
          sourceRoute: '/dues',
          actionType: settled ? 'NONE' : 'SETTLE_DUE',
          actionContext: d.paymentMode,
        });
      }
    }

    if (want('HABIT')) {
      const targets = await this.getAllTargets(userId, true);
      const comps = await db.targetCompletions
        .where('[userId+completedDate]')
        .between([userId, startDate], [userId, endDate], true, true)
        .toArray();
      const doneSet = new Set(comps.filter((c) => c.isCompleted).map((c) => `${c.targetId}:${c.completedDate}`));

      let cur = startDate;
      while (cur <= endDate) {
        for (const t of targets) {
          const done = doneSet.has(`${t.id}:${cur}`);
          if (!(t.isActive && isTargetScheduledFor(t, cur)) && !done) continue;
          events.push({
            eventId: `HABIT-${t.id}-${cur}`,
            sourceId: t.id,
            sourceModule: 'HABIT',
            title: t.title,
            description: 'Daily habit check-off',
            startDate: cur,
            startTime: null,
            endDate: cur,
            endTime: null,
            category: t.category || 'HABIT',
            status: done ? 'COMPLETED' : cur < todayIst ? 'OVERDUE' : 'UPCOMING',
            completed: done,
            amount: null,
            sourceRoute: '/targets',
            actionType: 'TOGGLE_HABIT',
            actionContext: cur,
          });
        }
        cur = shiftDays(cur, 1);
      }
    }

    if (want('LEARNING')) {
      const minWeek = toWeekMonday(startDate);
      const items = await db.weeklyLearning
        .where('[userId+weekStartDate]')
        .between([userId, minWeek], [userId, endDate], true, true)
        .toArray();
      for (const i of items) {
        const weekEnd = shiftDays(i.weekStartDate, 6);
        if (weekEnd < startDate || i.weekStartDate > endDate) continue;
        const done = i.status === 'DONE' || i.completedUnits >= i.targetUnits;
        const displayDate = weekEnd >= startDate && weekEnd <= endDate ? weekEnd : i.weekStartDate;
        events.push({
          eventId: `LEARNING-${i.id}`,
          sourceId: i.id,
          sourceModule: 'LEARNING',
          title: i.title,
          description: `${i.completedUnits}/${i.targetUnits} ${i.unitLabel}`,
          startDate: displayDate,
          startTime: null,
          endDate: displayDate,
          endTime: null,
          category: i.itemType,
          status: done ? 'COMPLETED' : weekEnd < todayIst ? 'OVERDUE' : 'UPCOMING',
          completed: done,
          amount: null,
          sourceRoute: '/learning',
          actionType: done ? 'NONE' : 'COMPLETE_LEARNING',
          actionContext: String(i.targetUnits),
        });
      }
    }

    if (want('SAVINGS')) {
      const savDash = await this.getSavingsDashboard(userId);
      for (const g of savDash.goals) {
        if (g.status === 'ARCHIVED' || !g.deadline || g.deadline < startDate || g.deadline > endDate) continue;
        const done = g.status === 'COMPLETED' || g.remainingAmount <= 0;
        events.push({
          eventId: `SAVINGS-${g.id}`,
          sourceId: g.id,
          sourceModule: 'SAVINGS',
          title: `Goal: ${g.name}`,
          description: g.description || 'Savings goal deadline',
          startDate: g.deadline,
          startTime: null,
          endDate: g.deadline,
          endTime: null,
          category: g.category,
          status: done ? 'COMPLETED' : g.deadline < todayIst ? 'OVERDUE' : 'UPCOMING',
          completed: done,
          amount: done ? g.targetAmount : g.remainingAmount,
          sourceRoute: '/savings',
          actionType: 'NONE',
          actionContext: null,
        });
      }
    }

    if (want('DAILY_LOG')) {
      const logs = await db.dailyLogs
        .where('[userId+logDate]')
        .between([userId, startDate], [userId, endDate], true, true)
        .toArray();
      for (const l of logs) {
        events.push({
          eventId: `LOG-${l.id}`,
          sourceId: l.id,
          sourceModule: 'DAILY_LOG',
          title: l.summary,
          description: `Activity logged under ${l.tag}`,
          startDate: l.logDate,
          startTime: l.timeSlot || null,
          endDate: l.logDate,
          endTime: null,
          category: l.tag,
          status: 'COMPLETED',
          completed: true,
          amount: null,
          sourceRoute: '/',
          actionType: 'NONE',
          actionContext: null,
        });
      }
    }

    if (want('PERSONAL')) {
      const personal = await db.calendarEvents.where('userId').equals(userId).toArray();
      for (const ev of personal) {
        const evEnd = ev.endDate || ev.startDate;
        if (ev.startDate > endDate || evEnd < startDate) continue;
        events.push({
          eventId: `PERSONAL-${ev.id}`,
          sourceId: ev.id,
          sourceModule: 'PERSONAL',
          title: ev.title,
          description: ev.description,
          startDate: ev.startDate,
          startTime: ev.startTime,
          endDate: evEnd,
          endTime: ev.endTime,
          category: ev.category,
          status: ev.completed ? 'COMPLETED' : evEnd < todayIst ? 'OVERDUE' : 'UPCOMING',
          completed: !!ev.completed,
          amount: null,
          sourceRoute: '/calendar',
          actionType: 'TOGGLE_PERSONAL',
          actionContext: null,
        });
      }
    }

    events.sort(
      (a, b) =>
        a.startDate.localeCompare(b.startDate) ||
        String(a.startTime || '').localeCompare(String(b.startTime || '')) ||
        a.title.localeCompare(b.title)
    );
    return { startDate, endDate, events, countsByModule: {} };
  },

  async getWeeklyReviewOverview(userId, weekStartInput) {
    const todayIst = getTodayIst();
    const weekStart = toWeekMonday(weekStartInput || todayIst);
    const weekEnd = shiftDays(weekStart, 6);
    const prevWeekStart = shiftDays(weekStart, -7);
    const currentWeekStart = toWeekMonday(todayIst);

    const isCurrentWeek = weekStart === currentWeekStart;
    const isFutureWeek = weekStart > currentWeekStart;
    const elapsedDays = isFutureWeek ? 0 : isCurrentWeek ? daysBetween(weekStart, todayIst) + 1 : 7;
    const evalEnd = isFutureWeek ? shiftDays(weekStart, -1) : isCurrentWeek ? todayIst : weekEnd;
    const prevEvalEnd = isFutureWeek ? shiftDays(prevWeekStart, -1) : shiftDays(prevWeekStart, elapsedDays - 1);

    let totalExpense = 0;
    let prevExpense = 0;
    const catTotals = {};
    const dailyTotals = {};

    if (!isFutureWeek) {
      const exps = await db.expenses
        .where('[userId+spentDate]')
        .between([userId, prevWeekStart], [userId, evalEnd], true, true)
        .toArray();
      for (const e of exps) {
        const amt = Number(e.amount || 0);
        if (e.spentDate >= weekStart && e.spentDate <= evalEnd) {
          totalExpense += amt;
          catTotals[e.category] = (catTotals[e.category] || 0) + amt;
          dailyTotals[e.spentDate] = (dailyTotals[e.spentDate] || 0) + amt;
        } else if (e.spentDate >= prevWeekStart && e.spentDate <= prevEvalEnd) {
          prevExpense += amt;
        }
      }
    }

    const expenseDelta = round2(totalExpense - prevExpense);
    const expenseChangePct = !isFutureWeek && prevExpense > 0 ? round1((expenseDelta / prevExpense) * 100) : null;
    const dailyAverageExpense = elapsedDays > 0 ? round2(totalExpense / elapsedDays) : 0;

    const categoryBreakdown = Object.entries(catTotals)
      .sort((a, b) => b[1] - a[1])
      .map(([category, amt]) => ({
        category,
        totalAmount: round2(amt),
        transactionCount: 0,
        percentage: totalExpense > 0 ? round1((amt / totalExpense) * 100) : 0,
      }));

    const dailyExpenseTrend = [];
    for (let i = 0; i < 7; i++) {
      const d = shiftDays(weekStart, i);
      dailyExpenseTrend.push({ date: d, dailyTotal: round2(dailyTotals[d] || 0) });
    }

    // Habits
    let totalScheduledHabits = 0;
    let totalCompletedHabits = 0;
    const habitBreakdown = [];
    if (!isFutureWeek) {
      const targets = await this.getAllTargets(userId, true);
      const comps = await db.targetCompletions
        .where('[userId+completedDate]')
        .between([userId, weekStart], [userId, evalEnd], true, true)
        .toArray();
      const doneSet = new Set(comps.filter((c) => c.isCompleted).map((c) => `${c.targetId}:${c.completedDate}`));

      for (const t of targets) {
        let sched = 0;
        let done = 0;
        let cur = weekStart;
        while (cur <= evalEnd) {
          const isDone = doneSet.has(`${t.id}:${cur}`);
          if ((t.isActive && isTargetScheduledFor(t, cur)) || isDone) {
            sched++;
            if (isDone) done++;
          }
          cur = shiftDays(cur, 1);
        }
        if (sched > 0) {
          habitBreakdown.push({
            targetId: t.id,
            title: t.title,
            category: t.category,
            scheduledCount: sched,
            completedCount: done,
            missedCount: Math.max(0, sched - done),
            completionPct: round1((done / sched) * 100),
          });
          totalScheduledHabits += sched;
          totalCompletedHabits += done;
        }
      }
    }

    const habitCompletionPct = totalScheduledHabits > 0 ? round1((totalCompletedHabits / totalScheduledHabits) * 100) : 0;
    const bestPerformingHabit =
      [...habitBreakdown].filter((h) => h.completedCount > 0).sort((a, b) => b.completionPct - a.completionPct)[0] || null;
    const mostMissedHabit =
      [...habitBreakdown].filter((h) => h.missedCount > 0).sort((a, b) => b.missedCount - a.missedCount)[0] || null;

    const logs = await db.dailyLogs
      .where('[userId+logDate]')
      .between([userId, weekStart], [userId, weekEnd], true, true)
      .toArray();
    const tagMap = {};
    for (const l of logs) tagMap[l.tag] = (tagMap[l.tag] || 0) + 1;
    const activityBreakdown = Object.entries(tagMap).map(([tag, count]) => ({
      tag,
      count,
      sharePct: logs.length > 0 ? round1((count / logs.length) * 100) : 0,
    }));

    const learningResp = await this.getWeeklyLearning(userId, weekStart);
    const completedLearningGoals = learningResp.items.filter(
      (i) => i.status === 'DONE' || i.completedUnits >= i.targetUnits
    ).length;

    const savTxs = await db.savingsTransactions.where('userId').equals(userId).toArray();
    let savingsContributions = 0;
    let savingsWithdrawals = 0;
    for (const tx of savTxs) {
      if (tx.transactionDate >= weekStart && tx.transactionDate <= weekEnd) {
        if (tx.type === 'CONTRIBUTION') savingsContributions += Number(tx.amount || 0);
        else savingsWithdrawals += Number(tx.amount || 0);
      }
    }
    const netSavings = round2(savingsContributions - savingsWithdrawals);

    const keyAchievements = [];
    const attentionAreas = [];
    if (!isFutureWeek) {
      if (expenseChangePct !== null && expenseChangePct <= -10) {
        keyAchievements.push(`Reduced spending by ${Math.abs(expenseChangePct)}% vs equivalent period last week.`);
      } else if (expenseChangePct !== null && expenseChangePct >= 20) {
        attentionAreas.push(`Spending increased by ${expenseChangePct}% vs equivalent period last week.`);
      }
      if (totalScheduledHabits > 0) {
        if (habitCompletionPct >= 80) keyAchievements.push(`Strong habit consistency at ${habitCompletionPct}%.`);
        else if (habitCompletionPct < 50) attentionAreas.push(`Habit completion is at ${habitCompletionPct}%.`);
      }
      if (mostMissedHabit && mostMissedHabit.missedCount >= 2) {
        attentionAreas.push(`Most missed habit: ${mostMissedHabit.title} (${mostMissedHabit.missedCount} missed).`);
      }
      if (netSavings > 0) keyAchievements.push(`Net positive savings: ${formatMoney(netSavings)}.`);
    }

    const reviewRow = await db.weeklyReviews.where('[userId+weekStartDate]').equals([userId, weekStart]).first();

    return {
      report: {
        weekStartDate: weekStart,
        weekEndDate: weekEnd,
        previousWeekStartDate: prevWeekStart,
        previousWeekEndDate: prevEvalEnd,
        elapsedDays,
        currentWeek: isCurrentWeek,
        futureWeek: isFutureWeek,
        totalExpense: round2(totalExpense),
        previousWeekExpense: round2(prevExpense),
        expenseDelta,
        expenseChangePct,
        dailyAverageExpense,
        highestSpendingCategory: categoryBreakdown[0]?.category || null,
        highestCategoryAmount: categoryBreakdown[0]?.totalAmount || 0,
        categoryBreakdown,
        dailyExpenseTrend,
        totalScheduledHabits,
        totalCompletedHabits,
        habitCompletionPct,
        bestPerformingHabit,
        mostMissedHabit,
        habitBreakdown,
        totalActivitiesLogged: logs.length,
        activityBreakdown,
        learningGoalCount: learningResp.items.length,
        completedLearningGoals,
        learningCompletionPct: learningResp.overallCoveragePct,
        learningItems: learningResp.items,
        savingsContributions: round2(savingsContributions),
        savingsWithdrawals: round2(savingsWithdrawals),
        netSavings,
        contributionCount: 0,
        withdrawalCount: 0,
        keyAchievements,
        attentionAreas,
      },
      review: reviewRow || null,
    };
  },

  async getWeeklyReviewHistory(userId) {
    const rows = await db.weeklyReviews.where('userId').equals(userId).toArray();
    rows.sort((a, b) => String(b.weekStartDate).localeCompare(String(a.weekStartDate)));
    return rows;
  },

  async getTodayDashboard(userId, date) {
    const queryDate = date || getTodayIst();
    const ym = queryDate.slice(0, 7);
    const expData = await this.getExpenses(userId, { month: ym });
    const targetData = await this.getTodayTargets(userId, queryDate);
    const todayLogs = await this.getDailyLogs(userId, queryDate);
    const weekMonday = toWeekMonday(queryDate);
    const weeklyLearning = await this.getWeeklyLearning(userId, weekMonday);
    const weeklyOverview = await this.getWeeklyReviewOverview(userId, weekMonday);

    const prevYm = shiftYearMonth(ym, -1);
    const prevBounds = getMonthBounds(prevYm);
    const cutoffDay = Math.min(Number(queryDate.slice(8, 10)), prevBounds.daysInMonth);
    const prevExps = await db.expenses
      .where('[userId+spentDate]')
      .between([userId, prevBounds.start], [userId, `${prevYm}-${String(cutoffDay).padStart(2, '0')}`], true, true)
      .toArray();
    const prevTotal = prevExps.reduce((s, e) => s + Number(e.amount || 0), 0);
    const spendDelta = round2(expData.overallMonthTotal - prevTotal);
    const spendDeltaPct = prevTotal > 0 ? round1((spendDelta / prevTotal) * 100) : 0;

    const calWindowStart = shiftDays(queryDate, -7);
    const calWindowEnd = shiftDays(queryDate, 7);
    const upcomingResp = await this.getUnifiedCalendar(userId, calWindowStart, calWindowEnd, [
      'RECURRING_BILL',
      'EMI',
      'DUE',
      'LEARNING',
      'SAVINGS',
      'PERSONAL',
    ]);
    const upcomingEvents = upcomingResp.events
      .filter((e) => !e.completed && (e.status === 'OVERDUE' || (e.startDate >= queryDate && e.startDate <= calWindowEnd)))
      .slice(0, 8);

    const r = weeklyOverview.report;
    return {
      date: queryDate,
      finance: {
        todayTotal: expData.todayTotal,
        weekTotal: expData.weekTotal,
        monthTotal: expData.overallMonthTotal,
        monthlyBudget: expData.monthlyBudget,
        budgetUsedPct: expData.budgetUsedPct,
      },
      targets: {
        completedCount: targetData.completedCount,
        totalActiveCount: targetData.totalCount,
        completionPct: targetData.scorePct,
        items: targetData.items.map((t) => ({ id: t.id, title: t.title, category: t.category, completed: t.completed })),
      },
      todayLogs,
      weeklyLearning,
      pulse: {
        currentTargetStreakDays: targetData.currentStreak,
        monthSpendDeltaVsLastMonth: spendDelta,
        monthSpendDeltaPct: spendDeltaPct,
      },
      weeklySummary: {
        weekStartDate: r.weekStartDate,
        weekEndDate: r.weekEndDate,
        weeklyExpense: r.totalExpense,
        expenseChangePct: r.expenseChangePct,
        habitCompletionPct: r.habitCompletionPct,
        totalActivitiesLogged: r.totalActivitiesLogged,
        netSavings: r.netSavings,
        learningCompletionPct: r.learningCompletionPct,
      },
      upcomingEvents,
      partialHistory: !(await isHistoricalSynced(userId)),
    };
  },

  async getAnalyticsOverview(userId, month) {
    const todayIst = getTodayIst();
    const currentYm = todayIst.slice(0, 7);
    const bounds = getMonthBounds(month);
    const prevYm = shiftYearMonth(bounds.ym, -1);
    const prevBounds = getMonthBounds(prevYm);
    const histStart = `${shiftYearMonth(bounds.ym, -3)}-01`;

    const windowExps = await db.expenses
      .where('[userId+spentDate]')
      .between([userId, histStart], [userId, bounds.end], true, true)
      .toArray();

    const curExps = windowExps.filter((e) => e.spentDate >= bounds.start && e.spentDate <= bounds.end);
    const prevExps = windowExps.filter((e) => e.spentDate >= prevBounds.start && e.spentDate <= prevBounds.end);

    const monthTotal = round2(curExps.reduce((s, e) => s + Number(e.amount || 0), 0));
    const previousMonthTotal = round2(prevExps.reduce((s, e) => s + Number(e.amount || 0), 0));
    const budgetRow = await db.monthlyBudgets.where('[userId+budgetMonth]').equals([userId, bounds.ym]).first();
    const monthlyBudget = Number(budgetRow?.amount || 0);
    const budgetUsedPct = monthlyBudget > 0 ? round1((monthTotal / monthlyBudget) * 100) : 0;

    const daysElapsed =
      bounds.ym === currentYm ? Number(todayIst.slice(8, 10)) : bounds.ym < currentYm ? bounds.daysInMonth : 0;
    const dailyAverage = daysElapsed > 0 ? round2(monthTotal / daysElapsed) : 0;

    const catMap = {};
    const catCount = {};
    const dailyMap = {};
    for (const e of curExps) {
      const amt = Number(e.amount || 0);
      catMap[e.category] = (catMap[e.category] || 0) + amt;
      catCount[e.category] = (catCount[e.category] || 0) + 1;
      dailyMap[e.spentDate] = (dailyMap[e.spentDate] || 0) + amt;
    }

    const categorySpend = Object.entries(catMap)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, amt]) => ({
        category: cat,
        totalAmount: round2(amt),
        transactionCount: catCount[cat],
        percentage: monthTotal > 0 ? round1((amt / monthTotal) * 100) : 0,
      }));

    const prevCatMap = {};
    for (const e of prevExps) {
      prevCatMap[e.category] = (prevCatMap[e.category] || 0) + Number(e.amount || 0);
    }
    const allCats = Array.from(new Set([...Object.keys(catMap), ...Object.keys(prevCatMap)]));
    const categoryComparison = allCats.map((cat) => ({
      category: cat,
      currentMonth: round2(catMap[cat] || 0),
      previousMonth: round2(prevCatMap[cat] || 0),
    }));

    const trendEndDay = bounds.ym === currentYm ? Math.min(daysElapsed, bounds.daysInMonth) : bounds.daysInMonth;
    const dailyTrend = [];
    for (let d = 1; d <= trendEndDay; d++) {
      const dateStr = `${bounds.ym}-${String(d).padStart(2, '0')}`;
      dailyTrend.push({ date: dateStr, dailyTotal: round2(dailyMap[dateStr] || 0) });
    }

    // 60-day habit heatmap
    const activeTargets = await this.getAllTargets(userId, false);
    const heatStart = shiftDays(todayIst, -59);
    const comps = await db.targetCompletions
      .where('[userId+completedDate]')
      .between([userId, heatStart], [userId, todayIst], true, true)
      .toArray();
    const compCounts = {};
    for (const c of comps) {
      if (c.isCompleted) compCounts[c.completedDate] = (compCounts[c.completedDate] || 0) + 1;
    }
    const targetConsistency = [];
    for (let i = 0; i < 60; i++) {
      const d = shiftDays(heatStart, i);
      const sched = activeTargets.filter((t) => isTargetScheduledFor(t, d)).length;
      const done = compCounts[d] || 0;
      const scorePct = sched > 0 ? Math.min(100, round1((done / sched) * 100)) : done > 0 ? 100 : 0;
      targetConsistency.push({ date: d, completedCount: done, totalActive: sched, scorePct });
    }

    const sixWeeksMonday = toWeekMonday(shiftDays(todayIst, -35));
    const learningItems = await db.weeklyLearning
      .where('[userId+weekStartDate]')
      .between([userId, sixWeeksMonday], [userId, todayIst], true, true)
      .toArray();
    const weekGroups = {};
    for (const w of learningItems) {
      if (!weekGroups[w.weekStartDate]) weekGroups[w.weekStartDate] = [];
      weekGroups[w.weekStartDate].push(w);
    }
    const weeklyLearning = Object.keys(weekGroups)
      .sort()
      .map((wm) => {
        const list = weekGroups[wm];
        const done = list.reduce((s, x) => s + Number(x.completedUnits || 0), 0);
        const planned = list.reduce((s, x) => s + Number(x.targetUnits || 0), 0);
        return {
          weekStartDate: wm,
          category: 'ALL',
          completedUnits: done,
          targetUnits: planned,
          coveragePct: planned > 0 ? Math.min(100, round1((done / planned) * 100)) : 0,
        };
      });

    const todayTargets = await this.getTodayTargets(userId, todayIst);

    // Local Smart Expense Insights
    const smartInsights = [];
    if (monthlyBudget > 0 && monthTotal > 0) {
      if (budgetUsedPct >= 100) {
        smartInsights.push({
          id: 'budget-exceeded',
          type: 'BUDGET',
          severity: 'CRITICAL',
          title: 'Monthly Budget Exceeded',
          message: `You have used ${budgetUsedPct}% (${formatMoney(monthTotal)}) of your ${formatMoney(monthlyBudget)} budget.`,
          metric: `${budgetUsedPct}%`,
        });
      } else if (budgetUsedPct >= 75) {
        smartInsights.push({
          id: 'budget-warning',
          type: 'BUDGET',
          severity: 'WARNING',
          title: 'Approaching Budget Limit',
          message: `${budgetUsedPct}% of your monthly budget is used so far.`,
          metric: `${budgetUsedPct}%`,
        });
      }
    }
    if (categorySpend[0]) {
      smartInsights.push({
        id: 'top-category',
        type: 'CATEGORY',
        severity: 'INFO',
        title: `Top Category: ${categorySpend[0].category}`,
        message: `${categorySpend[0].category} accounts for ${categorySpend[0].percentage}% (${formatMoney(categorySpend[0].totalAmount)}) of this month's spend.`,
        metric: formatMoney(categorySpend[0].totalAmount),
      });
    }
    const peakDayEntry = Object.entries(dailyMap).sort((a, b) => b[1] - a[1])[0];
    if (peakDayEntry) {
      smartInsights.push({
        id: 'peak-day',
        type: 'PEAK',
        severity: 'INFO',
        title: 'Highest Spending Day',
        message: `Peak daily spend occurred on ${peakDayEntry[0]} (${formatMoney(peakDayEntry[1])}).`,
        metric: formatMoney(peakDayEntry[1]),
      });
    }

    const histComplete = await isHistoricalSynced(userId);
    if (!histComplete) {
      smartInsights.unshift({
        id: 'partial-history-sync',
        type: 'INFO',
        severity: 'INFO',
        title: 'Historical Sync In Progress',
        message: 'Multi-month trends and comparisons reflect locally cached history until background sync finishes.',
        metric: 'Syncing',
      });
    }

    return {
      month: bounds.ym,
      monthTotal,
      previousMonthTotal,
      monthlyBudget,
      budgetUsedPct,
      dailyAverage,
      currentStreak: todayTargets.currentStreak,
      bestStreak: todayTargets.bestStreak,
      categorySpend,
      categoryComparison,
      dailyTrend,
      targetConsistency,
      weeklyLearning,
      smartInsights,
      partialHistory: !histComplete,
    };
  },

  async getFinancialForecast(userId, month, simulation = null) {
    const todayIst = getTodayIst();
    const currentYm = todayIst.slice(0, 7);
    const bounds = getMonthBounds(month);
    const isCurrentMonth = bounds.ym === currentYm;
    const isHistoricalCompleted = bounds.ym < currentYm;
    const isFutureMonth = bounds.ym > currentYm;
    const hasSimulation = !!(simulation && !isHistoricalCompleted);

    const elapsedDays = isHistoricalCompleted ? bounds.daysInMonth : isCurrentMonth ? Number(todayIst.slice(8, 10)) : 0;
    const remainingDays = isHistoricalCompleted ? 0 : Math.max(0, bounds.daysInMonth - elapsedDays);

    const histStart = `${shiftYearMonth(bounds.ym, -3)}-01`;
    const prevYm = shiftYearMonth(bounds.ym, -1);
    const prevBounds = getMonthBounds(prevYm);

    const [windowExps, budgetRow, bills, emiPlans, emiPayments] = await Promise.all([
      db.expenses.where('[userId+spentDate]').between([userId, histStart], [userId, bounds.end], true, true).toArray(),
      db.monthlyBudgets.where('[userId+budgetMonth]').equals([userId, bounds.ym]).first(),
      db.recurringBills.where('userId').equals(userId).toArray(),
      db.emiPlans.where('userId').equals(userId).toArray(),
      db.emiPayments.where('userId').equals(userId).toArray(),
    ]);

    const isBillMatch = (bill, exp) => {
      const note = String(exp.note || '').trim().toLowerCase();
      const title = String(bill.title || '').trim().toLowerCase();
      if (!note || !title) return false;
      if (note === `${title} (recurring)`) return true;
      return note === title && Number(bill.amount) === Number(exp.amount);
    };

    const isRecurringLike = (exp) => {
      const note = String(exp.note || '').trim().toLowerCase();
      if (note.endsWith('(recurring)')) return true;
      return bills.some((b) => isBillMatch(b, exp));
    };

    const curExps = windowExps.filter((e) => e.spentDate >= bounds.start && e.spentDate <= bounds.end);
    const prevExps = windowExps.filter((e) => e.spentDate >= prevBounds.start && e.spentDate <= prevBounds.end);
    const priorExps = windowExps.filter((e) => e.spentDate < bounds.start);

    const actualExpenses = round2(curExps.reduce((s, e) => s + Number(e.amount || 0), 0));
    const recordedRecurringExpenses = round2(
      curExps.filter(isRecurringLike).reduce((s, e) => s + Number(e.amount || 0), 0)
    );
    const variableActualExpenses = Math.max(0, round2(actualExpenses - recordedRecurringExpenses));
    const averageDailySpending = elapsedDays > 0 ? round2(actualExpenses / elapsedDays) : 0;
    const currentVarDaily = elapsedDays > 0 ? round2(variableActualExpenses / elapsedDays) : 0;

    // 3-month variable daily baseline
    const priorMonths = new Set(priorExps.map((e) => e.spentDate.slice(0, 7)));
    const priorVarSum = priorExps.filter((e) => !isRecurringLike(e)).reduce((s, e) => s + Number(e.amount || 0), 0);
    const priorTotalDays = Array.from(priorMonths).reduce((s, ym) => s + getMonthBounds(ym).daysInMonth, 0);
    const historicalVariableDailyRate = priorTotalDays > 0 ? round2(priorVarSum / priorTotalDays) : 0;

    let baseVarDaily = 0;
    if (!isHistoricalCompleted) {
      if (isFutureMonth) baseVarDaily = historicalVariableDailyRate;
      else if (elapsedDays < 5 && historicalVariableDailyRate > 0) {
        const w = elapsedDays / 5;
        baseVarDaily = round2(currentVarDaily * w + historicalVariableDailyRate * (1 - w));
      } else {
        baseVarDaily = currentVarDaily > 0 ? currentVarDaily : historicalVariableDailyRate;
      }
    }

    let effectiveVariableDailyRate = baseVarDaily;
    if (hasSimulation) {
      if (simulation.dailySpendAdjustmentPct != null) {
        effectiveVariableDailyRate = effectiveVariableDailyRate * (1 + Number(simulation.dailySpendAdjustmentPct) / 100);
      }
      if (simulation.dailySpendAdjustmentAmount != null) {
        effectiveVariableDailyRate = effectiveVariableDailyRate + Number(simulation.dailySpendAdjustmentAmount);
      }
      effectiveVariableDailyRate = Math.max(0, round2(effectiveVariableDailyRate));
    }

    const projectedRemainingVariableExpenses = round2(effectiveVariableDailyRate * remainingDays);

    const exclBills = new Set(hasSimulation && Array.isArray(simulation.excludedBillIds) ? simulation.excludedBillIds : []);
    let upcomingUnpaidRecurringBills = 0;
    const recurringBillCommitments = bills.map((bill) => {
      const alreadyPaid = bounds.ym === bill.lastLoggedMonth || curExps.some((e) => isBillMatch(bill, e));
      const includedInForecast = !isHistoricalCompleted && !alreadyPaid && !exclBills.has(bill.id);
      if (includedInForecast) upcomingUnpaidRecurringBills += Number(bill.amount || 0);
      return {
        id: bill.id,
        commitmentType: 'RECURRING_BILL',
        title: bill.title,
        amount: bill.amount,
        category: bill.category,
        dueDay: bill.dueDay,
        alreadyPaid,
        includedInForecast,
      };
    });
    upcomingUnpaidRecurringBills = round2(upcomingUnpaidRecurringBills);

    const paidByEmi = {};
    for (const p of emiPayments) {
      if (!paidByEmi[p.emiId]) paidByEmi[p.emiId] = new Set();
      paidByEmi[p.emiId].add(p.paidMonth);
    }
    const exclEmis = new Set(hasSimulation && Array.isArray(simulation.excludedEmiIds) ? simulation.excludedEmiIds : []);
    let upcomingUnpaidEmis = 0;
    const emiCommitments = [];
    for (const plan of emiPlans) {
      const endYm = shiftYearMonth(plan.startMonth, plan.totalMonths - 1);
      if (bounds.ym < plan.startMonth || bounds.ym > endYm) continue;
      const alreadyPaid = !!(paidByEmi[plan.id] && paidByEmi[plan.id].has(bounds.ym));
      const includedInForecast = !isHistoricalCompleted && !alreadyPaid && !exclEmis.has(plan.id);
      if (includedInForecast) upcomingUnpaidEmis += Number(plan.monthlyAmount || 0);
      emiCommitments.push({
        id: plan.id,
        commitmentType: 'EMI',
        title: plan.title,
        amount: plan.monthlyAmount,
        category: 'EMI',
        dueDay: plan.dueDay,
        alreadyPaid,
        includedInForecast,
      });
    }
    upcomingUnpaidEmis = round2(upcomingUnpaidEmis);

    const simulationExtraExpense =
      hasSimulation && simulation.extraUpcomingExpense != null ? Math.max(0, round2(Number(simulation.extraUpcomingExpense))) : 0;

    const expectedMonthEndExpenses = round2(
      actualExpenses + projectedRemainingVariableExpenses + upcomingUnpaidRecurringBills + simulationExtraExpense
    );
    const expectedMonthEndTotalCommitments = round2(expectedMonthEndExpenses + upcomingUnpaidEmis);

    const storedBudget = Number(budgetRow?.amount || 0);
    const monthlyBudget =
      hasSimulation && simulation.plannedBudgetOverride != null
        ? Math.max(0, round2(Number(simulation.plannedBudgetOverride)))
        : storedBudget;

    const estimatedRemainingBudget = monthlyBudget > 0 ? round2(monthlyBudget - expectedMonthEndTotalCommitments) : 0;
    const expectedBudgetUtilizationPct =
      monthlyBudget > 0 ? round1((expectedMonthEndTotalCommitments / monthlyBudget) * 100) : 0;
    const potentialOverspending =
      monthlyBudget > 0 && expectedMonthEndTotalCommitments > monthlyBudget
        ? round2(expectedMonthEndTotalCommitments - monthlyBudget)
        : 0;

    let budgetRiskLevel = 'NO_BUDGET';
    if (monthlyBudget > 0) {
      budgetRiskLevel =
        expectedBudgetUtilizationPct >= 100 ? 'HIGH' : expectedBudgetUtilizationPct >= 85 ? 'MODERATE' : 'LOW';
    }

    const previousMonthTotal = round2(prevExps.reduce((s, e) => s + Number(e.amount || 0), 0));
    const projectedVsPreviousMonthDelta = round2(expectedMonthEndTotalCommitments - previousMonthTotal);
    const projectedVsPreviousMonthPct =
      previousMonthTotal > 0 ? round1((projectedVsPreviousMonthDelta / previousMonthTotal) * 100) : null;

    // Daily line series
    const actualByDay = {};
    for (const e of curExps) {
      const d = Number(e.spentDate.slice(8, 10));
      actualByDay[d] = (actualByDay[d] || 0) + Number(e.amount || 0);
    }
    const schedByDay = {};
    if (!isHistoricalCompleted) {
      const firstFuture = Math.min(bounds.daysInMonth, elapsedDays + 1);
      for (const item of [...recurringBillCommitments, ...emiCommitments]) {
        if (item.includedInForecast) {
          const day = Math.max(firstFuture, Math.min(bounds.daysInMonth, Math.max(1, item.dueDay || 1)));
          schedByDay[day] = (schedByDay[day] || 0) + Number(item.amount || 0);
        }
      }
      if (simulationExtraExpense > 0) {
        schedByDay[firstFuture] = (schedByDay[firstFuture] || 0) + simulationExtraExpense;
      }
    }

    const dailySeries = [];
    let actualRunning = 0;
    let projRunning = 0;
    for (let day = 1; day <= bounds.daysInMonth; day++) {
      const dateStr = `${bounds.ym}-${String(day).padStart(2, '0')}`;
      const label = String(day).padStart(2, '0');
      if (day <= elapsedDays) {
        actualRunning = round2(actualRunning + (actualByDay[day] || 0));
        projRunning = actualRunning;
        dailySeries.push({
          day,
          date: dateStr,
          label,
          actualCumulative: actualRunning,
          projectedCumulative: !isHistoricalCompleted && day === elapsedDays ? actualRunning : null,
        });
      } else {
        projRunning = round2(projRunning + effectiveVariableDailyRate + (schedByDay[day] || 0));
        dailySeries.push({
          day,
          date: dateStr,
          label,
          actualCumulative: null,
          projectedCumulative: projRunning,
        });
      }
    }

    return {
      month: bounds.ym,
      currentMonth: isCurrentMonth,
      historicalCompleted: isHistoricalCompleted,
      futureMonth: isFutureMonth,
      simulated: hasSimulation,
      daysInMonth: bounds.daysInMonth,
      elapsedDays,
      remainingDays,
      actualExpenses,
      variableActualExpenses,
      recordedRecurringExpenses,
      averageDailySpending,
      effectiveVariableDailyRate,
      historicalVariableDailyRate,
      projectedRemainingVariableExpenses,
      upcomingUnpaidRecurringBills,
      upcomingUnpaidEmis,
      simulationExtraExpense,
      expectedMonthEndExpenses,
      expectedMonthEndTotalCommitments,
      monthlyBudget,
      estimatedRemainingBudget,
      expectedBudgetUtilizationPct,
      potentialOverspending,
      budgetRiskLevel,
      previousMonthTotal,
      previousMonthEquivalentSpend: 0,
      projectedVsPreviousMonthDelta,
      projectedVsPreviousMonthPct,
      recurringBillCommitments,
      emiCommitments,
      dailySeries,
    };
  },
};
