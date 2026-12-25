package com.dinfolio.analytics;

import com.dinfolio.analytics.dto.*;
import com.dinfolio.common.DateUtil;
import com.dinfolio.dues.*;
import com.dinfolio.expense.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;

@Service
public class FinancialForecastService {

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);
    private static final int EARLY_MONTH_SMOOTHING_DAYS = 5;

    private final ExpenseRepository expenseRepository;
    private final MonthlyBudgetRepository monthlyBudgetRepository;
    private final RecurringBillRepository recurringBillRepository;
    private final EmiPlanRepository emiPlanRepository;
    private final EmiPaymentRepository emiPaymentRepository;

    public FinancialForecastService(
            ExpenseRepository expenseRepository,
            MonthlyBudgetRepository monthlyBudgetRepository,
            RecurringBillRepository recurringBillRepository,
            EmiPlanRepository emiPlanRepository,
            EmiPaymentRepository emiPaymentRepository
    ) {
        this.expenseRepository = expenseRepository;
        this.monthlyBudgetRepository = monthlyBudgetRepository;
        this.recurringBillRepository = recurringBillRepository;
        this.emiPlanRepository = emiPlanRepository;
        this.emiPaymentRepository = emiPaymentRepository;
    }

    @Transactional(readOnly = true)
    public FinancialForecastResponse getForecast(Long userId, String month) {
        return calculateForecast(userId, month, null, DateUtil.todayIst());
    }

    @Transactional(readOnly = true)
    public FinancialForecastResponse simulateForecast(Long userId, ForecastSimulationRequest request) {
        String month = request != null ? request.month() : null;
        return calculateForecast(userId, month, request, DateUtil.todayIst());
    }

    public FinancialForecastResponse calculateForecast(
            Long userId,
            String month,
            ForecastSimulationRequest simulation,
            LocalDate todayIst
    ) {
        LocalDate referenceToday = todayIst != null ? todayIst : DateUtil.todayIst();
        YearMonth ym = DateUtil.parseYearMonth(month);
        YearMonth currentYm = YearMonth.from(referenceToday);

        boolean isCurrentMonth = ym.equals(currentYm);
        boolean isHistoricalCompleted = ym.isBefore(currentYm);
        boolean isFutureMonth = ym.isAfter(currentYm);
        boolean hasSimulation = simulation != null && !isHistoricalCompleted;

        int daysInMonth = ym.lengthOfMonth();
        int elapsedDays = isHistoricalCompleted ? daysInMonth : (isCurrentMonth ? referenceToday.getDayOfMonth() : 0);
        int remainingDays = isHistoricalCompleted ? 0 : Math.max(0, daysInMonth - elapsedDays);

        LocalDate monthStart = ym.atDay(1);
        LocalDate monthEnd = ym.atEndOfMonth();
        YearMonth prevYm = ym.minusMonths(1);
        LocalDate prevStart = prevYm.atDay(1);
        LocalDate prevEnd = prevYm.atEndOfMonth();
        LocalDate historyStart = ym.minusMonths(3).atDay(1);

        List<Expense> windowExpenses = expenseRepository
                .findByUserIdAndSpentDateBetweenOrderBySpentDateDescIdDesc(userId, historyStart, monthEnd);
        BigDecimal storedBudget = monthlyBudgetRepository
                .findByUserIdAndBudgetMonth(userId, ym.toString())
                .map(MonthlyBudget::getAmount)
                .orElse(BigDecimal.ZERO);
        List<RecurringBill> bills = recurringBillRepository.findByUserIdOrderByDueDayAscIdAsc(userId);
        List<EmiPlan> emiPlans = emiPlanRepository.findByUserIdOrderByStartMonthDescIdDesc(userId);
        List<EmiPayment> emiPayments = emiPaymentRepository.findByUserId(userId);

        List<Expense> currentMonthExpenses = new ArrayList<>();
        List<Expense> prevMonthFullExpenses = new ArrayList<>();
        List<Expense> prevMonthEquivalentExpenses = new ArrayList<>();
        List<Expense> priorHistoryExpenses = new ArrayList<>();

        int equivCutoffDay = elapsedDays > 0 ? Math.min(elapsedDays, prevYm.lengthOfMonth()) : prevYm.lengthOfMonth();
        LocalDate prevEquivEnd = prevYm.atDay(equivCutoffDay);

        for (Expense e : windowExpenses) {
            if (e.getSpentDate() == null || e.getAmount() == null) {
                continue;
            }
            LocalDate d = e.getSpentDate();
            if (!d.isBefore(monthStart) && !d.isAfter(monthEnd)) {
                currentMonthExpenses.add(e);
            } else {
                priorHistoryExpenses.add(e);
                if (!d.isBefore(prevStart) && !d.isAfter(prevEnd)) {
                    prevMonthFullExpenses.add(e);
                    if (!d.isAfter(prevEquivEnd)) {
                        prevMonthEquivalentExpenses.add(e);
                    }
                }
            }
        }

        BigDecimal actualExpenses = sumAmounts(currentMonthExpenses);
        BigDecimal recordedRecurringExpenses = BigDecimal.ZERO;
        for (Expense e : currentMonthExpenses) {
            if (isRecurringExpenseRecord(e, bills)) {
                recordedRecurringExpenses = recordedRecurringExpenses.add(e.getAmount());
            }
        }
        BigDecimal variableActualExpenses = actualExpenses.subtract(recordedRecurringExpenses).max(BigDecimal.ZERO);

        BigDecimal averageDailySpending = elapsedDays > 0
                ? actualExpenses.divide(BigDecimal.valueOf(elapsedDays), 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;
        BigDecimal currentVariableDailyRate = elapsedDays > 0
                ? variableActualExpenses.divide(BigDecimal.valueOf(elapsedDays), 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        BigDecimal historicalVariableDailyRate = computeHistoricalVariableDailyRate(priorHistoryExpenses, bills);

        BigDecimal baseVariableDailyRate;
        if (isHistoricalCompleted) {
            baseVariableDailyRate = BigDecimal.ZERO;
        } else if (isFutureMonth) {
            baseVariableDailyRate = historicalVariableDailyRate;
        } else if (elapsedDays < EARLY_MONTH_SMOOTHING_DAYS && historicalVariableDailyRate.compareTo(BigDecimal.ZERO) > 0) {
            BigDecimal currentWeight = BigDecimal.valueOf(elapsedDays)
                    .divide(BigDecimal.valueOf(EARLY_MONTH_SMOOTHING_DAYS), 4, RoundingMode.HALF_UP);
            BigDecimal histWeight = BigDecimal.ONE.subtract(currentWeight);
            baseVariableDailyRate = currentVariableDailyRate.multiply(currentWeight)
                    .add(historicalVariableDailyRate.multiply(histWeight))
                    .setScale(2, RoundingMode.HALF_UP);
        } else {
            baseVariableDailyRate = currentVariableDailyRate.compareTo(BigDecimal.ZERO) > 0
                    ? currentVariableDailyRate
                    : historicalVariableDailyRate;
        }

        BigDecimal effectiveVariableDailyRate = baseVariableDailyRate;
        if (hasSimulation) {
            if (simulation.dailySpendAdjustmentPct() != null) {
                BigDecimal factor = BigDecimal.ONE.add(
                        BigDecimal.valueOf(simulation.dailySpendAdjustmentPct()).divide(HUNDRED, 4, RoundingMode.HALF_UP)
                );
                effectiveVariableDailyRate = effectiveVariableDailyRate.multiply(factor);
            }
            if (simulation.dailySpendAdjustmentAmount() != null) {
                effectiveVariableDailyRate = effectiveVariableDailyRate.add(simulation.dailySpendAdjustmentAmount());
            }
            effectiveVariableDailyRate = effectiveVariableDailyRate.max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        }

        BigDecimal projectedRemainingVariableExpenses = effectiveVariableDailyRate
                .multiply(BigDecimal.valueOf(remainingDays))
                .setScale(2, RoundingMode.HALF_UP);

        // Unpaid Recurring Bills (prevent double counting bills already logged in expenses or lastLoggedMonth)
        Set<Long> excludedBillIds = (hasSimulation && simulation.excludedBillIds() != null)
                ? new HashSet<>(simulation.excludedBillIds())
                : Set.of();

        List<ForecastCommitmentItemDto> recurringCommitments = new ArrayList<>();
        BigDecimal upcomingUnpaidRecurringBills = BigDecimal.ZERO;
        for (RecurringBill bill : bills) {
            boolean alreadyPaid = ym.toString().equals(bill.getLastLoggedMonth())
                    || isBillMatchedInExpenses(bill, currentMonthExpenses);
            boolean included = !isHistoricalCompleted && !alreadyPaid && !excludedBillIds.contains(bill.getId());
            recurringCommitments.add(new ForecastCommitmentItemDto(
                    bill.getId(),
                    "RECURRING_BILL",
                    bill.getTitle(),
                    bill.getAmount(),
                    bill.getCategory(),
                    bill.getDueDay(),
                    alreadyPaid,
                    included
            ));
            if (included) {
                upcomingUnpaidRecurringBills = upcomingUnpaidRecurringBills.add(bill.getAmount());
            }
        }

        // Unpaid EMIs (separate scheduled commitments; also guard against manual expense entries)
        Map<Long, Set<String>> paidMonthsByEmi = new HashMap<>();
        for (EmiPayment p : emiPayments) {
            paidMonthsByEmi.computeIfAbsent(p.getEmiId(), k -> new HashSet<>()).add(p.getPaidMonth());
        }
        Set<Long> excludedEmiIds = (hasSimulation && simulation.excludedEmiIds() != null)
                ? new HashSet<>(simulation.excludedEmiIds())
                : Set.of();

        List<ForecastCommitmentItemDto> emiCommitments = new ArrayList<>();
        BigDecimal upcomingUnpaidEmis = BigDecimal.ZERO;
        for (EmiPlan plan : emiPlans) {
            YearMonth startYm = YearMonth.parse(plan.getStartMonth());
            YearMonth endYm = startYm.plusMonths(plan.getTotalMonths() - 1L);
            if (ym.isBefore(startYm) || ym.isAfter(endYm)) {
                continue;
            }
            boolean alreadyPaid = paidMonthsByEmi.getOrDefault(plan.getId(), Set.of()).contains(ym.toString())
                    || isEmiMatchedInExpenses(plan, currentMonthExpenses);
            boolean included = !isHistoricalCompleted && !alreadyPaid && !excludedEmiIds.contains(plan.getId());
            emiCommitments.add(new ForecastCommitmentItemDto(
                    plan.getId(),
                    "EMI",
                    plan.getTitle(),
                    plan.getMonthlyAmount(),
                    "EMI",
                    plan.getDueDay(),
                    alreadyPaid,
                    included
            ));
            if (included) {
                upcomingUnpaidEmis = upcomingUnpaidEmis.add(plan.getMonthlyAmount());
            }
        }

        BigDecimal simulationExtraExpense = (hasSimulation && simulation.extraUpcomingExpense() != null)
                ? simulation.extraUpcomingExpense().max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        BigDecimal expectedMonthEndExpenses = actualExpenses
                .add(projectedRemainingVariableExpenses)
                .add(upcomingUnpaidRecurringBills)
                .add(simulationExtraExpense);

        BigDecimal expectedMonthEndTotalCommitments = expectedMonthEndExpenses.add(upcomingUnpaidEmis);

        BigDecimal effectiveBudget = (hasSimulation && simulation.plannedBudgetOverride() != null)
                ? simulation.plannedBudgetOverride().max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP)
                : storedBudget;

        BigDecimal estimatedRemainingBudget = effectiveBudget.compareTo(BigDecimal.ZERO) > 0
                ? effectiveBudget.subtract(expectedMonthEndTotalCommitments)
                : BigDecimal.ZERO;

        double expectedBudgetUtilizationPct = effectiveBudget.compareTo(BigDecimal.ZERO) > 0
                ? round1(expectedMonthEndTotalCommitments.divide(effectiveBudget, 4, RoundingMode.HALF_UP)
                        .multiply(HUNDRED).doubleValue())
                : 0.0;

        BigDecimal potentialOverspending = (effectiveBudget.compareTo(BigDecimal.ZERO) > 0
                && expectedMonthEndTotalCommitments.compareTo(effectiveBudget) > 0)
                ? expectedMonthEndTotalCommitments.subtract(effectiveBudget)
                : BigDecimal.ZERO;

        String budgetRiskLevel;
        if (effectiveBudget.compareTo(BigDecimal.ZERO) <= 0) {
            budgetRiskLevel = "NO_BUDGET";
        } else if (expectedBudgetUtilizationPct >= 100.0) {
            budgetRiskLevel = "HIGH";
        } else if (expectedBudgetUtilizationPct >= 85.0) {
            budgetRiskLevel = "MODERATE";
        } else {
            budgetRiskLevel = "LOW";
        }

        BigDecimal previousMonthTotal = sumAmounts(prevMonthFullExpenses);
        BigDecimal previousMonthEquivalentSpend = sumAmounts(prevMonthEquivalentExpenses);
        BigDecimal projectedVsPrevDelta = expectedMonthEndTotalCommitments.subtract(previousMonthTotal);
        Double projectedVsPrevPct = previousMonthTotal.compareTo(BigDecimal.ZERO) > 0
                ? round1(projectedVsPrevDelta.divide(previousMonthTotal, 4, RoundingMode.HALF_UP)
                        .multiply(HUNDRED).doubleValue())
                : null;

        List<ForecastDailyPointDto> dailySeries = buildDailySeries(
                ym,
                daysInMonth,
                elapsedDays,
                isHistoricalCompleted,
                currentMonthExpenses,
                effectiveVariableDailyRate,
                recurringCommitments,
                emiCommitments,
                simulationExtraExpense
        );

        return new FinancialForecastResponse(
                ym.toString(),
                isCurrentMonth,
                isHistoricalCompleted,
                isFutureMonth,
                hasSimulation,
                daysInMonth,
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
                effectiveBudget,
                estimatedRemainingBudget,
                expectedBudgetUtilizationPct,
                potentialOverspending,
                budgetRiskLevel,
                previousMonthTotal,
                previousMonthEquivalentSpend,
                projectedVsPrevDelta,
                projectedVsPrevPct,
                recurringCommitments,
                emiCommitments,
                dailySeries
        );
    }

    private BigDecimal computeHistoricalVariableDailyRate(List<Expense> priorHistoryExpenses, List<RecurringBill> bills) {
        if (priorHistoryExpenses.isEmpty()) {
            return BigDecimal.ZERO;
        }
        Set<YearMonth> activePriorMonths = new HashSet<>();
        BigDecimal variableTotal = BigDecimal.ZERO;
        for (Expense e : priorHistoryExpenses) {
            activePriorMonths.add(YearMonth.from(e.getSpentDate()));
            if (!isRecurringExpenseRecord(e, bills)) {
                variableTotal = variableTotal.add(e.getAmount());
            }
        }
        int totalDays = activePriorMonths.stream().mapToInt(YearMonth::lengthOfMonth).sum();
        if (totalDays <= 0 || variableTotal.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO;
        }
        return variableTotal.divide(BigDecimal.valueOf(totalDays), 2, RoundingMode.HALF_UP);
    }

    private boolean isRecurringExpenseRecord(Expense expense, List<RecurringBill> bills) {
        String note = expense.getNote() != null ? expense.getNote().trim().toLowerCase(Locale.ROOT) : "";
        if (note.endsWith("(recurring)")) {
            return true;
        }
        for (RecurringBill bill : bills) {
            if (isBillMatchedSingleExpense(bill, expense)) {
                return true;
            }
        }
        return false;
    }

    private boolean isBillMatchedInExpenses(RecurringBill bill, List<Expense> monthExpenses) {
        for (Expense e : monthExpenses) {
            if (isBillMatchedSingleExpense(bill, e)) {
                return true;
            }
        }
        return false;
    }

    private boolean isBillMatchedSingleExpense(RecurringBill bill, Expense expense) {
        if (bill.getTitle() == null || expense.getNote() == null || expense.getAmount() == null) {
            return false;
        }
        String note = expense.getNote().trim().toLowerCase(Locale.ROOT);
        String title = bill.getTitle().trim().toLowerCase(Locale.ROOT);
        if (note.equals(title + " (recurring)")) {
            return true;
        }
        return note.equals(title) && bill.getAmount().compareTo(expense.getAmount()) == 0;
    }

    private boolean isEmiMatchedInExpenses(EmiPlan plan, List<Expense> monthExpenses) {
        if (plan.getTitle() == null || plan.getMonthlyAmount() == null) {
            return false;
        }
        String title = plan.getTitle().trim().toLowerCase(Locale.ROOT);
        for (Expense e : monthExpenses) {
            if (e.getNote() != null && e.getAmount() != null) {
                String note = e.getNote().trim().toLowerCase(Locale.ROOT);
                if ((note.equals(title) || note.equals(title + " (emi)"))
                        && plan.getMonthlyAmount().compareTo(e.getAmount()) == 0) {
                    return true;
                }
            }
        }
        return false;
    }

    private List<ForecastDailyPointDto> buildDailySeries(
            YearMonth ym,
            int daysInMonth,
            int elapsedDays,
            boolean isHistoricalCompleted,
            List<Expense> currentMonthExpenses,
            BigDecimal effectiveVariableDailyRate,
            List<ForecastCommitmentItemDto> recurringCommitments,
            List<ForecastCommitmentItemDto> emiCommitments,
            BigDecimal simulationExtraExpense
    ) {
        Map<Integer, BigDecimal> actualByDay = new HashMap<>();
        for (Expense e : currentMonthExpenses) {
            int day = e.getSpentDate().getDayOfMonth();
            actualByDay.merge(day, e.getAmount(), BigDecimal::add);
        }

        Map<Integer, BigDecimal> scheduledByDay = new HashMap<>();
        if (!isHistoricalCompleted) {
            int firstFutureDay = Math.min(daysInMonth, elapsedDays + 1);
            for (ForecastCommitmentItemDto item : recurringCommitments) {
                if (item.includedInForecast()) {
                    int targetDay = Math.max(firstFutureDay, Math.min(daysInMonth, Math.max(1, item.dueDay())));
                    scheduledByDay.merge(targetDay, item.amount(), BigDecimal::add);
                }
            }
            for (ForecastCommitmentItemDto item : emiCommitments) {
                if (item.includedInForecast()) {
                    int targetDay = Math.max(firstFutureDay, Math.min(daysInMonth, Math.max(1, item.dueDay())));
                    scheduledByDay.merge(targetDay, item.amount(), BigDecimal::add);
                }
            }
            if (simulationExtraExpense.compareTo(BigDecimal.ZERO) > 0) {
                scheduledByDay.merge(firstFutureDay, simulationExtraExpense, BigDecimal::add);
            }
        }

        List<ForecastDailyPointDto> points = new ArrayList<>(daysInMonth);
        BigDecimal actualRunning = BigDecimal.ZERO;
        BigDecimal projectedRunning = BigDecimal.ZERO;

        for (int day = 1; day <= daysInMonth; day++) {
            LocalDate date = ym.atDay(day);
            String label = String.format("%02d", day);

            if (day <= elapsedDays) {
                actualRunning = actualRunning.add(actualByDay.getOrDefault(day, BigDecimal.ZERO));
                projectedRunning = actualRunning;
                // Anchor the last actual day to both series so the dashed projected line connects smoothly
                BigDecimal projPoint = (!isHistoricalCompleted && day == elapsedDays) ? actualRunning : null;
                points.add(new ForecastDailyPointDto(day, date, label, actualRunning, projPoint));
            } else {
                projectedRunning = projectedRunning
                        .add(effectiveVariableDailyRate)
                        .add(scheduledByDay.getOrDefault(day, BigDecimal.ZERO));
                points.add(new ForecastDailyPointDto(day, date, label, null, projectedRunning));
            }
        }
        return points;
    }

    private BigDecimal sumAmounts(List<Expense> expenses) {
        BigDecimal total = BigDecimal.ZERO;
        for (Expense e : expenses) {
            if (e.getAmount() != null) {
                total = total.add(e.getAmount());
            }
        }
        return total;
    }

    private double round1(double value) {
        return Math.round(value * 10.0) / 10.0;
    }
}
