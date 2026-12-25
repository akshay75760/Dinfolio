package com.dinfolio.analytics;

import com.dinfolio.analytics.dto.ExpenseInsightDto;
import com.dinfolio.common.DateUtil;
import com.dinfolio.expense.*;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class SmartExpenseInsightService {

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);
    private static final BigDecimal ANOMALY_MULTIPLIER = BigDecimal.valueOf(2.0);
    private static final BigDecimal ANOMALY_MIN_AMOUNT = BigDecimal.valueOf(500);
    private static final BigDecimal MIN_SIGNIFICANT_CATEGORY_SHIFT = BigDecimal.valueOf(200);
    private static final int MIN_CATEGORY_HISTORY_SIZE = 3;
    private static final int MIN_OVERALL_HISTORY_SIZE = 5;
    private static final DateTimeFormatter DISPLAY_DATE_FMT = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);

    private final ExpenseRepository expenseRepository;
    private final MonthlyBudgetRepository monthlyBudgetRepository;
    private final RecurringBillRepository recurringBillRepository;

    public SmartExpenseInsightService(
            ExpenseRepository expenseRepository,
            MonthlyBudgetRepository monthlyBudgetRepository,
            RecurringBillRepository recurringBillRepository
    ) {
        this.expenseRepository = expenseRepository;
        this.monthlyBudgetRepository = monthlyBudgetRepository;
        this.recurringBillRepository = recurringBillRepository;
    }

    public List<ExpenseInsightDto> generateInsights(Long userId, YearMonth ym) {
        return generateInsights(userId, ym, DateUtil.todayIst());
    }

    public List<ExpenseInsightDto> generateInsights(Long userId, YearMonth ym, LocalDate todayIst) {
        if (userId == null || ym == null) {
            return List.of();
        }
        LocalDate referenceToday = todayIst != null ? todayIst : DateUtil.todayIst();

        LocalDate monthStart = ym.atDay(1);
        LocalDate monthEnd = ym.atEndOfMonth();
        YearMonth prevYm = ym.minusMonths(1);
        LocalDate prevStart = prevYm.atDay(1);
        LocalDate prevEnd = prevYm.atEndOfMonth();
        LocalDate historyStart = ym.minusMonths(3).atDay(1);

        List<Expense> windowExpenses = expenseRepository
                .findByUserIdAndSpentDateBetweenOrderBySpentDateDescIdDesc(userId, historyStart, monthEnd);
        BigDecimal monthlyBudget = monthlyBudgetRepository
                .findByUserIdAndBudgetMonth(userId, ym.toString())
                .map(MonthlyBudget::getAmount)
                .orElse(BigDecimal.ZERO);
        List<RecurringBill> existingBills = recurringBillRepository
                .findByUserIdOrderByDueDayAscIdAsc(userId);

        List<Expense> currentMonthExpenses = new ArrayList<>();
        List<Expense> prevMonthExpenses = new ArrayList<>();
        List<Expense> priorHistoryExpenses = new ArrayList<>();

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
                    prevMonthExpenses.add(e);
                }
            }
        }

        List<ExpenseInsightDto> insights = new ArrayList<>();
        YearMonth currentYm = YearMonth.from(referenceToday);

        if (ym.isAfter(currentYm) && currentMonthExpenses.isEmpty()) {
            insights.add(new ExpenseInsightDto(
                    "upcoming-month",
                    "INFO",
                    "INFO",
                    "Upcoming Month",
                    "No spending insights yet for " + ym + " because this period has not started.",
                    ym.toString()
            ));
            return insights;
        }

        BigDecimal monthTotal = sumAmounts(currentMonthExpenses);

        // 1. Budget Utilization Thresholds (50%, 75%, 90%, 100%)
        buildBudgetInsight(ym, monthTotal, monthlyBudget).ifPresent(insights::add);

        // Handle empty current month gracefully without division-by-zero
        if (currentMonthExpenses.isEmpty()) {
            BigDecimal prevTotal = sumAmounts(prevMonthExpenses);
            if (prevTotal.compareTo(BigDecimal.ZERO) > 0) {
                insights.add(new ExpenseInsightDto(
                        "empty-month",
                        "INFO",
                        "INFO",
                        "No Expenses Logged Yet",
                        "No expenses recorded for " + ym + " yet (previous month total was " + formatInr(prevTotal) + ").",
                        "₹0"
                ));
            } else {
                insights.add(new ExpenseInsightDto(
                        "insufficient-data",
                        "INFO",
                        "INFO",
                        "Insufficient Spending History",
                        "Log expenses in " + ym + " to unlock month-over-month trends, spike alerts, and recurring suggestions.",
                        "0 txns"
                ));
            }
            return insights;
        }

        // 2. Equivalent-Range Month-over-Month Comparison
        LocalDate currentEqEnd;
        LocalDate prevEqEnd;
        String rangeLabel;
        if (ym.equals(currentYm)) {
            int cutoffDay = referenceToday.getDayOfMonth();
            currentEqEnd = referenceToday;
            prevEqEnd = prevYm.atDay(Math.min(cutoffDay, prevYm.lengthOfMonth()));
            rangeLabel = "days 1–" + cutoffDay;
        } else {
            currentEqEnd = monthEnd;
            prevEqEnd = prevEnd;
            rangeLabel = "full month";
        }

        List<Expense> currentEqExpenses = filterUpTo(currentMonthExpenses, currentEqEnd);
        List<Expense> prevEqExpenses = filterUpTo(prevMonthExpenses, prevEqEnd);

        insights.add(buildEquivalentComparisonInsight(currentEqExpenses, prevEqExpenses, rangeLabel, prevYm));

        // 3. Highest Spending Category
        Map<String, BigDecimal> categoryTotals = groupTotalsByCategory(currentMonthExpenses);
        buildHighestCategoryInsight(ym, monthTotal, categoryTotals).ifPresent(insights::add);

        // 4. Category-Wise Spending Shift Insights (Equivalent Range)
        buildCategoryShiftInsights(
                groupTotalsByCategory(currentEqExpenses),
                groupTotalsByCategory(prevEqExpenses),
                rangeLabel
        ).forEach(insights::add);

        // 5. Highest Spending Day
        buildHighestDayInsight(currentMonthExpenses).ifPresent(insights::add);

        // 6. Unusually High Expense Detection
        buildAnomalyInsight(currentMonthExpenses, priorHistoryExpenses).ifPresent(insights::add);

        // 7. Potential Recurring Expense Detection (Read-Only)
        insights.addAll(buildPotentialRecurringInsights(windowExpenses, existingBills, ym));

        return insights;
    }

    private Optional<ExpenseInsightDto> buildBudgetInsight(YearMonth ym, BigDecimal monthTotal, BigDecimal monthlyBudget) {
        if (monthlyBudget == null || monthlyBudget.compareTo(BigDecimal.ZERO) <= 0) {
            if (monthTotal.compareTo(BigDecimal.ZERO) > 0) {
                return Optional.of(new ExpenseInsightDto(
                        "budget-unset",
                        "BUDGET",
                        "INFO",
                        "Set a Monthly Budget",
                        "Configure a budget for " + ym + " on the Expenses page to receive 50%, 75%, 90%, and 100% threshold alerts.",
                        "No cap"
                ));
            }
            return Optional.empty();
        }

        double pct = monthTotal.divide(monthlyBudget, 4, RoundingMode.HALF_UP)
                .multiply(HUNDRED)
                .doubleValue();
        double pctRounded = Math.round(pct * 10.0) / 10.0;
        String metric = pctRounded + "%";

        if (pct >= 100.0) {
            BigDecimal over = monthTotal.subtract(monthlyBudget);
            String detail = over.compareTo(BigDecimal.ZERO) > 0
                    ? "You spent " + formatInr(monthTotal) + ", exceeding your " + formatInr(monthlyBudget) + " budget by " + formatInr(over) + "."
                    : "You reached 100% of your " + formatInr(monthlyBudget) + " monthly budget.";
            return Optional.of(new ExpenseInsightDto(
                    "budget-100",
                    "BUDGET",
                    "CRITICAL",
                    "Budget Limit Reached (100%+)",
                    detail,
                    metric
            ));
        }

        BigDecimal remaining = monthlyBudget.subtract(monthTotal);
        if (pct >= 90.0) {
            return Optional.of(new ExpenseInsightDto(
                    "budget-90",
                    "BUDGET",
                    "CRITICAL",
                    "90% Budget Alert",
                    "You have used " + pctRounded + "% of your " + formatInr(monthlyBudget) + " budget. Only " + formatInr(remaining) + " left.",
                    metric
            ));
        }
        if (pct >= 75.0) {
            return Optional.of(new ExpenseInsightDto(
                    "budget-75",
                    "BUDGET",
                    "WARNING",
                    "75% Budget Warning",
                    "You have used " + pctRounded + "% of your monthly budget with " + formatInr(remaining) + " remaining.",
                    metric
            ));
        }
        if (pct >= 50.0) {
            return Optional.of(new ExpenseInsightDto(
                    "budget-50",
                    "BUDGET",
                    "INFO",
                    "50% Budget Milestone",
                    "You have crossed half your monthly budget (" + pctRounded + "% used, " + formatInr(remaining) + " left).",
                    metric
            ));
        }
        if (monthTotal.compareTo(BigDecimal.ZERO) > 0) {
            return Optional.of(new ExpenseInsightDto(
                    "budget-healthy",
                    "BUDGET",
                    "POSITIVE",
                    "Healthy Budget Pace",
                    "Only " + pctRounded + "% of your " + formatInr(monthlyBudget) + " budget is used so far (" + formatInr(remaining) + " left).",
                    metric
            ));
        }
        return Optional.empty();
    }

    private ExpenseInsightDto buildEquivalentComparisonInsight(
            List<Expense> currentEq,
            List<Expense> prevEq,
            String rangeLabel,
            YearMonth prevYm
    ) {
        BigDecimal currentTotal = sumAmounts(currentEq);
        BigDecimal prevTotal = sumAmounts(prevEq);

        if (prevTotal.compareTo(BigDecimal.ZERO) <= 0) {
            return new ExpenseInsightDto(
                    "mom-baseline",
                    "COMPARISON",
                    "INFO",
                    "New Spending Baseline",
                    "You spent " + formatInr(currentTotal) + " over " + rangeLabel + ". No spending data in " + prevYm + " for comparison yet.",
                    formatInr(currentTotal)
            );
        }

        BigDecimal delta = currentTotal.subtract(prevTotal);
        double pctChange = delta.divide(prevTotal, 4, RoundingMode.HALF_UP)
                .multiply(HUNDRED)
                .doubleValue();
        double absPct = Math.round(Math.abs(pctChange) * 10.0) / 10.0;

        if (delta.compareTo(BigDecimal.ZERO) < 0) {
            return new ExpenseInsightDto(
                    "mom-decrease",
                    "COMPARISON",
                    "POSITIVE",
                    "Spending Improved vs Last Month",
                    "You spent " + formatInr(delta.abs()) + " (" + absPct + "%) less during " + rangeLabel + " compared to " + prevYm + " (" + formatInr(prevTotal) + ").",
                    "-" + absPct + "%"
            );
        }
        if (delta.compareTo(BigDecimal.ZERO) > 0) {
            String severity = pctChange >= 15.0 ? "WARNING" : "INFO";
            String title = pctChange >= 15.0 ? "Spending Increased vs Last Month" : "Slightly Above Last Month";
            return new ExpenseInsightDto(
                    "mom-increase",
                    "COMPARISON",
                    severity,
                    title,
                    "You spent " + formatInr(delta) + " (" + absPct + "%) more during " + rangeLabel + " compared to " + prevYm + " (" + formatInr(prevTotal) + ").",
                    "+" + absPct + "%"
            );
        }
        return new ExpenseInsightDto(
                "mom-steady",
                "COMPARISON",
                "INFO",
                "Matching Last Month's Pace",
                "Your spending over " + rangeLabel + " matches " + prevYm + " exactly at " + formatInr(currentTotal) + ".",
                "0%"
        );
    }

    private Optional<ExpenseInsightDto> buildHighestCategoryInsight(
            YearMonth ym,
            BigDecimal monthTotal,
            Map<String, BigDecimal> categoryTotals
    ) {
        if (categoryTotals.isEmpty() || monthTotal.compareTo(BigDecimal.ZERO) <= 0) {
            return Optional.empty();
        }
        Map.Entry<String, BigDecimal> top = categoryTotals.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .orElse(null);
        if (top == null) {
            return Optional.empty();
        }

        double sharePct = top.getValue().divide(monthTotal, 4, RoundingMode.HALF_UP)
                .multiply(HUNDRED)
                .doubleValue();
        double shareRounded = Math.round(sharePct * 10.0) / 10.0;
        String severity = (categoryTotals.size() > 1 && sharePct >= 50.0) ? "WARNING" : "INFO";

        return Optional.of(new ExpenseInsightDto(
                "highest-category",
                "CATEGORY",
                severity,
                "Highest Category: " + top.getKey(),
                top.getKey() + " leads " + ym + " at " + formatInr(top.getValue()) + " (" + shareRounded + "% of monthly spend).",
                shareRounded + "%"
        ));
    }

    private List<ExpenseInsightDto> buildCategoryShiftInsights(
            Map<String, BigDecimal> currentCatMap,
            Map<String, BigDecimal> prevCatMap,
            String rangeLabel
    ) {
        if (prevCatMap.isEmpty()) {
            return List.of();
        }

        Set<String> allCats = new LinkedHashSet<>();
        allCats.addAll(currentCatMap.keySet());
        allCats.addAll(prevCatMap.keySet());

        String topIncreaseCat = null;
        BigDecimal topIncreaseDelta = BigDecimal.ZERO;
        double topIncreasePct = 0.0;

        String topDecreaseCat = null;
        BigDecimal topDecreaseAbs = BigDecimal.ZERO;
        double topDecreasePct = 0.0;

        for (String cat : allCats) {
            BigDecimal cur = currentCatMap.getOrDefault(cat, BigDecimal.ZERO);
            BigDecimal prev = prevCatMap.getOrDefault(cat, BigDecimal.ZERO);
            BigDecimal delta = cur.subtract(prev);

            if (prev.compareTo(BigDecimal.ZERO) > 0) {
                double pct = delta.divide(prev, 4, RoundingMode.HALF_UP).multiply(HUNDRED).doubleValue();
                if (delta.compareTo(MIN_SIGNIFICANT_CATEGORY_SHIFT) >= 0 && pct >= 20.0 && delta.compareTo(topIncreaseDelta) > 0) {
                    topIncreaseCat = cat;
                    topIncreaseDelta = delta;
                    topIncreasePct = Math.round(pct * 10.0) / 10.0;
                } else if (delta.negate().compareTo(MIN_SIGNIFICANT_CATEGORY_SHIFT) >= 0 && pct <= -15.0 && delta.negate().compareTo(topDecreaseAbs) > 0) {
                    topDecreaseCat = cat;
                    topDecreaseAbs = delta.negate();
                    topDecreasePct = Math.round(Math.abs(pct) * 10.0) / 10.0;
                }
            }
        }

        List<ExpenseInsightDto> result = new ArrayList<>();
        if (topIncreaseCat != null) {
            result.add(new ExpenseInsightDto(
                    "category-rise",
                    "CATEGORY",
                    "WARNING",
                    topIncreaseCat + " Spend Surged",
                    topIncreaseCat + " rose by " + formatInr(topIncreaseDelta) + " (+" + topIncreasePct + "%) over " + rangeLabel + " compared to last month.",
                    "+" + topIncreasePct + "%"
            ));
        }
        if (topDecreaseCat != null) {
            result.add(new ExpenseInsightDto(
                    "category-drop",
                    "CATEGORY",
                    "POSITIVE",
                    topDecreaseCat + " Savings",
                    "You cut " + topDecreaseCat + " spending by " + formatInr(topDecreaseAbs) + " (-" + topDecreasePct + "%) over " + rangeLabel + " vs last month.",
                    "-" + topDecreasePct + "%"
            ));
        }
        return result;
    }

    private Optional<ExpenseInsightDto> buildHighestDayInsight(List<Expense> currentMonthExpenses) {
        Map<LocalDate, BigDecimal> dailyTotals = new HashMap<>();
        Map<LocalDate, Integer> dailyCounts = new HashMap<>();
        for (Expense e : currentMonthExpenses) {
            dailyTotals.merge(e.getSpentDate(), e.getAmount(), BigDecimal::add);
            dailyCounts.merge(e.getSpentDate(), 1, Integer::sum);
        }
        Map.Entry<LocalDate, BigDecimal> peak = dailyTotals.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .orElse(null);
        if (peak == null || peak.getValue().compareTo(BigDecimal.ZERO) <= 0) {
            return Optional.empty();
        }
        LocalDate peakDate = peak.getKey();
        int count = dailyCounts.getOrDefault(peakDate, 1);

        return Optional.of(new ExpenseInsightDto(
                "highest-day",
                "PEAK",
                "INFO",
                "Peak Spending Day",
                "Highest single-day outflow was " + formatInr(peak.getValue()) + " on " + peakDate.format(DISPLAY_DATE_FMT) + " across " + count + (count == 1 ? " entry." : " entries."),
                formatInr(peak.getValue())
        ));
    }

    private Optional<ExpenseInsightDto> buildAnomalyInsight(
            List<Expense> currentMonthExpenses,
            List<Expense> priorHistoryExpenses
    ) {
        if (priorHistoryExpenses.size() < MIN_OVERALL_HISTORY_SIZE) {
            return Optional.empty();
        }

        BigDecimal overallHistorySum = sumAmounts(priorHistoryExpenses);
        BigDecimal overallAvg = overallHistorySum.divide(
                BigDecimal.valueOf(priorHistoryExpenses.size()), 2, RoundingMode.HALF_UP
        );

        Map<String, List<BigDecimal>> catHistory = new HashMap<>();
        for (Expense h : priorHistoryExpenses) {
            catHistory.computeIfAbsent(normalizeCategory(h.getCategory()), k -> new ArrayList<>()).add(h.getAmount());
        }

        Expense topAnomaly = null;
        BigDecimal topRatio = BigDecimal.ZERO;
        BigDecimal matchedBaseline = overallAvg;
        String matchedScope = "overall";

        for (Expense e : currentMonthExpenses) {
            if (e.getAmount().compareTo(ANOMALY_MIN_AMOUNT) < 0) {
                continue;
            }
            String cat = normalizeCategory(e.getCategory());
            List<BigDecimal> catAmounts = catHistory.getOrDefault(cat, List.of());

            BigDecimal baseline;
            String scope;
            if (catAmounts.size() >= MIN_CATEGORY_HISTORY_SIZE) {
                BigDecimal catSum = catAmounts.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
                baseline = catSum.divide(BigDecimal.valueOf(catAmounts.size()), 2, RoundingMode.HALF_UP);
                scope = cat;
            } else {
                baseline = overallAvg;
                scope = "overall";
            }

            if (baseline.compareTo(BigDecimal.ZERO) <= 0) {
                continue;
            }

            BigDecimal ratio = e.getAmount().divide(baseline, 2, RoundingMode.HALF_UP);
            if (ratio.compareTo(ANOMALY_MULTIPLIER) >= 0 && ratio.compareTo(topRatio) > 0) {
                topRatio = ratio;
                topAnomaly = e;
                matchedBaseline = baseline;
                matchedScope = scope;
            }
        }

        if (topAnomaly == null) {
            return Optional.empty();
        }

        String notePart = (topAnomaly.getNote() != null && !topAnomaly.getNote().isBlank())
                ? " (\"" + topAnomaly.getNote().trim() + "\")"
                : "";
        double roundedRatio = Math.round(topRatio.doubleValue() * 10.0) / 10.0;

        return Optional.of(new ExpenseInsightDto(
                "anomaly-spike",
                "ANOMALY",
                "WARNING",
                "Unusually High Expense Detected",
                formatInr(topAnomaly.getAmount()) + " in " + normalizeCategory(topAnomaly.getCategory()) + notePart
                        + " on " + topAnomaly.getSpentDate().format(DISPLAY_DATE_FMT)
                        + " is " + roundedRatio + "× your historical " + matchedScope + " average (" + formatInr(matchedBaseline) + ").",
                roundedRatio + "×"
        ));
    }

    private List<ExpenseInsightDto> buildPotentialRecurringInsights(
            List<Expense> windowExpenses,
            List<RecurringBill> existingBills,
            YearMonth targetYm
    ) {
        if (windowExpenses.size() < 2) {
            return List.of();
        }

        Map<String, List<Expense>> grouped = new LinkedHashMap<>();
        for (Expense e : windowExpenses) {
            String cat = normalizeCategory(e.getCategory());
            String note = e.getNote() != null ? e.getNote().trim().toLowerCase() : "";
            String key;
            if (note.length() >= 3) {
                String cleanNote = note.replaceAll("[^a-z0-9 ]", " ").replaceAll("\\s+", " ").trim();
                if (cleanNote.length() < 3) {
                    cleanNote = note;
                }
                key = cat + "::NOTE::" + cleanNote;
            } else {
                BigDecimal roundedAmt = e.getAmount().setScale(0, RoundingMode.HALF_UP);
                key = cat + "::AMT::" + roundedAmt;
            }
            grouped.computeIfAbsent(key, k -> new ArrayList<>()).add(e);
        }

        YearMonth prevYm = targetYm.minusMonths(1);
        List<ExpenseInsightDto> suggestions = new ArrayList<>();

        for (Map.Entry<String, List<Expense>> entry : grouped.entrySet()) {
            List<Expense> list = entry.getValue();
            Set<YearMonth> months = new HashSet<>();
            BigDecimal minAmt = null;
            BigDecimal maxAmt = null;
            BigDecimal sum = BigDecimal.ZERO;

            for (Expense e : list) {
                months.add(YearMonth.from(e.getSpentDate()));
                sum = sum.add(e.getAmount());
                minAmt = (minAmt == null || e.getAmount().compareTo(minAmt) < 0) ? e.getAmount() : minAmt;
                maxAmt = (maxAmt == null || e.getAmount().compareTo(maxAmt) > 0) ? e.getAmount() : maxAmt;
            }

            if (months.size() < 2) {
                continue;
            }
            if (!months.contains(targetYm) && !months.contains(prevYm)) {
                continue;
            }
            if (minAmt == null || minAmt.compareTo(BigDecimal.ZERO) <= 0) {
                continue;
            }
            // Consistent recurring amounts (within 15% variance)
            if (maxAmt.compareTo(minAmt.multiply(BigDecimal.valueOf(1.15))) > 0) {
                continue;
            }

            BigDecimal avgAmt = sum.divide(BigDecimal.valueOf(list.size()), 2, RoundingMode.HALF_UP);
            Expense sample = list.get(0);
            String cat = normalizeCategory(sample.getCategory());
            String label = (sample.getNote() != null && !sample.getNote().isBlank())
                    ? sample.getNote().trim()
                    : cat + " payment";

            if (isAlreadyRecurringBill(existingBills, cat, label, avgAmt)) {
                continue;
            }

            suggestions.add(new ExpenseInsightDto(
                    "potential-recurring-" + suggestions.size(),
                    "RECURRING",
                    "INFO",
                    "Potential Recurring Expense",
                    "\"" + label + "\" (~" + formatInr(avgAmt) + " in " + cat + ") appeared across " + months.size()
                            + " months. Consider saving it under Recurring Bills (not auto-added).",
                    months.size() + " mo"
            ));

            if (suggestions.size() >= 2) {
                break;
            }
        }

        return suggestions;
    }

    private boolean isAlreadyRecurringBill(
            List<RecurringBill> bills,
            String category,
            String label,
            BigDecimal avgAmt
    ) {
        String lowerLabel = label.toLowerCase();
        for (RecurringBill bill : bills) {
            String billCat = normalizeCategory(bill.getCategory());
            if (!billCat.equals(category)) {
                continue;
            }
            String billTitle = bill.getTitle() != null ? bill.getTitle().trim().toLowerCase() : "";
            boolean titleMatch = !billTitle.isEmpty() && (lowerLabel.contains(billTitle) || billTitle.contains(lowerLabel));
            BigDecimal diff = bill.getAmount().subtract(avgAmt).abs();
            BigDecimal tolerance = bill.getAmount().multiply(BigDecimal.valueOf(0.10));
            boolean amountMatch = diff.compareTo(tolerance) <= 0;
            if (titleMatch || amountMatch) {
                return true;
            }
        }
        return false;
    }

    private List<Expense> filterUpTo(List<Expense> expenses, LocalDate inclusiveEnd) {
        List<Expense> filtered = new ArrayList<>();
        for (Expense e : expenses) {
            if (!e.getSpentDate().isAfter(inclusiveEnd)) {
                filtered.add(e);
            }
        }
        return filtered;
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

    private Map<String, BigDecimal> groupTotalsByCategory(List<Expense> expenses) {
        Map<String, BigDecimal> map = new LinkedHashMap<>();
        for (Expense e : expenses) {
            map.merge(normalizeCategory(e.getCategory()), e.getAmount(), BigDecimal::add);
        }
        return map;
    }

    private String normalizeCategory(String category) {
        return (category != null && !category.isBlank()) ? category.trim().toUpperCase() : "OTHER";
    }

    private String formatInr(BigDecimal amount) {
        NumberFormat fmt = NumberFormat.getNumberInstance(Locale.of("en", "IN"));
        fmt.setMinimumFractionDigits(0);
        fmt.setMaximumFractionDigits(2);
        return "₹" + fmt.format(amount != null ? amount : BigDecimal.ZERO);
    }
}
