package com.dinfolio.analytics;

import com.dinfolio.analytics.dto.*;
import com.dinfolio.common.DateUtil;
import com.dinfolio.expense.Expense;
import com.dinfolio.expense.ExpenseRepository;
import com.dinfolio.expense.MonthlyBudget;
import com.dinfolio.expense.MonthlyBudgetRepository;
import com.dinfolio.learning.WeeklyLearningItem;
import com.dinfolio.learning.WeeklyLearningItemRepository;
import com.dinfolio.target.DailyTarget;
import com.dinfolio.target.DailyTargetRepository;
import com.dinfolio.target.TargetCompletionRepository;
import com.dinfolio.target.TargetService;
import com.dinfolio.target.dto.TodayTargetsResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;

@Service
public class AnalyticsService {

    private final ExpenseRepository expenseRepository;
    private final MonthlyBudgetRepository monthlyBudgetRepository;
    private final DailyTargetRepository targetRepository;
    private final TargetCompletionRepository completionRepository;
    private final TargetService targetService;
    private final WeeklyLearningItemRepository learningRepository;
    private final SmartExpenseInsightService smartExpenseInsightService;

    public AnalyticsService(
            ExpenseRepository expenseRepository,
            MonthlyBudgetRepository monthlyBudgetRepository,
            DailyTargetRepository targetRepository,
            TargetCompletionRepository completionRepository,
            TargetService targetService,
            WeeklyLearningItemRepository learningRepository,
            SmartExpenseInsightService smartExpenseInsightService
    ) {
        this.expenseRepository = expenseRepository;
        this.monthlyBudgetRepository = monthlyBudgetRepository;
        this.targetRepository = targetRepository;
        this.completionRepository = completionRepository;
        this.targetService = targetService;
        this.learningRepository = learningRepository;
        this.smartExpenseInsightService = smartExpenseInsightService;
    }

    @Transactional(readOnly = true)
    public AnalyticsOverviewResponse getOverview(Long userId, String month) {
        YearMonth ym = DateUtil.parseYearMonth(month);
        LocalDate start = ym.atDay(1);
        LocalDate end = ym.atEndOfMonth();

        // 1. Month Totals & Budget
        BigDecimal monthTotal = expenseRepository.sumAmountByDateRange(userId, start, end);
        BigDecimal monthlyBudget = monthlyBudgetRepository
                .findByUserIdAndBudgetMonth(userId, ym.toString())
                .map(MonthlyBudget::getAmount)
                .orElse(BigDecimal.ZERO);

        double budgetUsedPct = 0.0;
        if (monthlyBudget.compareTo(BigDecimal.ZERO) > 0) {
            budgetUsedPct = monthTotal.divide(monthlyBudget, 4, RoundingMode.HALF_UP)
                    .multiply(BigDecimal.valueOf(100))
                    .doubleValue();
        }

        LocalDate todayIst = DateUtil.todayIst();
        YearMonth currentYm = YearMonth.from(todayIst);
        int daysElapsed;
        if (ym.equals(currentYm)) {
            daysElapsed = todayIst.getDayOfMonth();
        } else if (ym.isBefore(currentYm)) {
            daysElapsed = ym.lengthOfMonth();
        } else {
            daysElapsed = 0;
        }

        BigDecimal dailyAverage = BigDecimal.ZERO;
        if (daysElapsed > 0) {
            dailyAverage = monthTotal.divide(BigDecimal.valueOf(daysElapsed), 2, RoundingMode.HALF_UP);
        }

        // 2. Category Spend Breakdown (Donut Chart)
        List<Object[]> rawCategories = expenseRepository.sumAmountByCategoryBetween(userId, start, end);
        List<CategorySpendDto> categorySpend = new ArrayList<>();
        for (Object[] row : rawCategories) {
            String cat = String.valueOf(row[0]);
            BigDecimal total = (BigDecimal) row[1];
            long count = ((Number) row[2]).longValue();
            double pct = 0.0;
            if (monthTotal.compareTo(BigDecimal.ZERO) > 0) {
                pct = total.divide(monthTotal, 4, RoundingMode.HALF_UP)
                        .multiply(BigDecimal.valueOf(100))
                        .doubleValue();
            }
            categorySpend.add(new CategorySpendDto(
                    cat,
                    total,
                    count,
                    Math.round(pct * 10.0) / 10.0
            ));
        }

        // 3. 30-Day Daily Expense Trend (Bar Chart)
        List<Object[]> rawDaily = expenseRepository.sumAmountByDateBetween(userId, start, end);
        Map<LocalDate, BigDecimal> dailyMap = new HashMap<>();
        for (Object[] row : rawDaily) {
            dailyMap.put((LocalDate) row[0], (BigDecimal) row[1]);
        }
        List<DailySpendDto> dailyTrend = new ArrayList<>();
        LocalDate trendEnd = end.isAfter(todayIst) && !ym.isBefore(currentYm) ? todayIst : end;
        LocalDate cursor = start;
        while (!cursor.isAfter(trendEnd)) {
            dailyTrend.add(new DailySpendDto(cursor, dailyMap.getOrDefault(cursor, BigDecimal.ZERO)));
            cursor = cursor.plusDays(1);
        }

        // 4. Target Consistency Grid (Last 60 Days Heatmap)
        LocalDate heatmapStart = todayIst.minusDays(59);
        List<DailyTarget> activeTargets = targetRepository.findByUserIdAndIsActiveTrueOrderBySortOrderAscIdAsc(userId);
        List<Object[]> rawCompletions = completionRepository.countCompletedTargetsByDateSince(userId, heatmapStart);
        Map<LocalDate, Long> completionMap = new HashMap<>();
        for (Object[] row : rawCompletions) {
            completionMap.put((LocalDate) row[0], ((Number) row[1]).longValue());
        }

        List<TargetConsistencyDto> targetConsistency = new ArrayList<>();
        LocalDate heatCursor = heatmapStart;
        while (!heatCursor.isAfter(todayIst)) {
            long done = completionMap.getOrDefault(heatCursor, 0L);
            LocalDate currDate = heatCursor;
            long scheduledCount = activeTargets.stream().filter(t -> t.isScheduledFor(currDate)).count();
            double score = scheduledCount > 0
                    ? Math.min(100.0, ((double) done / scheduledCount) * 100.0)
                    : (done > 0 ? 100.0 : 0.0);
            targetConsistency.add(new TargetConsistencyDto(
                    heatCursor,
                    (int) done,
                    (int) scheduledCount,
                    Math.round(score * 10.0) / 10.0
            ));
            heatCursor = heatCursor.plusDays(1);
        }

        // 5. Weekly Learning Coverage (Last 6 Weeks)
        LocalDate sixWeeksAgoMonday = DateUtil.toWeekMonday(todayIst.minusWeeks(5));
        List<WeeklyLearningItem> learningItems = learningRepository.findItemsSince(userId, sixWeeksAgoMonday);

        Map<LocalDate, List<WeeklyLearningItem>> weekGroups = new TreeMap<>();
        for (WeeklyLearningItem item : learningItems) {
            weekGroups.computeIfAbsent(item.getWeekStartDate(), k -> new ArrayList<>()).add(item);
        }

        List<WeeklyLearningCoverageDto> weeklyLearning = new ArrayList<>();
        for (Map.Entry<LocalDate, List<WeeklyLearningItem>> entry : weekGroups.entrySet()) {
            LocalDate wMonday = entry.getKey();
            List<WeeklyLearningItem> wItems = entry.getValue();

            int done = wItems.stream().mapToInt(WeeklyLearningItem::getCompletedUnits).sum();
            int planned = wItems.stream().mapToInt(WeeklyLearningItem::getTargetUnits).sum();
            double cov = planned > 0 ? Math.min(100.0, ((double) done / planned) * 100.0) : 0.0;

            weeklyLearning.add(new WeeklyLearningCoverageDto(
                    wMonday,
                    "ALL",
                    done,
                    planned,
                    Math.round(cov * 10.0) / 10.0
            ));
        }

        // Streaks
        TodayTargetsResponse targetResp = targetService.getTodayTargets(userId, todayIst);

        // Month-to-Month Comparison
        YearMonth prevYm = ym.minusMonths(1);
        LocalDate prevStart = prevYm.atDay(1);
        LocalDate prevEnd = prevYm.atEndOfMonth();
        BigDecimal previousMonthTotal = expenseRepository.sumAmountByDateRange(userId, prevStart, prevEnd);

        Map<String, BigDecimal> currentCatMap = new LinkedHashMap<>();
        for (CategorySpendDto dto : categorySpend) {
            currentCatMap.put(dto.category(), dto.totalAmount());
        }
        List<Object[]> rawPrevCategories = expenseRepository.sumAmountByCategoryBetween(userId, prevStart, prevEnd);
        Map<String, BigDecimal> prevCatMap = new LinkedHashMap<>();
        for (Object[] row : rawPrevCategories) {
            String cat = String.valueOf(row[0]);
            BigDecimal total = (BigDecimal) row[1];
            prevCatMap.put(cat, total);
        }
        Set<String> allCats = new LinkedHashSet<>();
        allCats.addAll(currentCatMap.keySet());
        allCats.addAll(prevCatMap.keySet());
        List<CategoryComparisonDto> categoryComparison = new ArrayList<>();
        for (String catName : allCats) {
            categoryComparison.add(new CategoryComparisonDto(
                    catName,
                    currentCatMap.getOrDefault(catName, BigDecimal.ZERO),
                    prevCatMap.getOrDefault(catName, BigDecimal.ZERO)
            ));
        }

        List<ExpenseInsightDto> smartInsights = smartExpenseInsightService.generateInsights(userId, ym, todayIst);

        return new AnalyticsOverviewResponse(
                ym.toString(),
                monthTotal,
                previousMonthTotal,
                monthlyBudget,
                budgetUsedPct,
                dailyAverage,
                targetResp.currentStreak(),
                targetResp.bestStreak(),
                categorySpend,
                categoryComparison,
                dailyTrend,
                targetConsistency,
                weeklyLearning,
                smartInsights
        );
    }

    @Transactional(readOnly = true)
    public byte[] exportMonthlyExpensesCsv(Long userId, String month) {
        YearMonth ym = DateUtil.parseYearMonth(month);
        LocalDate start = ym.atDay(1);
        LocalDate end = ym.atEndOfMonth();

        List<Expense> expenses = expenseRepository.findFilteredExpenses(userId, start, end, null, null);

        StringBuilder sb = new StringBuilder();
        sb.append("ID,Spent Date,Category,Amount (INR),Payment Mode,Note,Created At\n");

        for (Expense e : expenses) {
            sb.append(e.getId()).append(",");
            sb.append(e.getSpentDate()).append(",");
            sb.append(e.getCategory()).append(",");
            sb.append(e.getAmount()).append(",");
            sb.append(e.getPaymentMode()).append(",");
            sb.append(escapeCsv(e.getNote())).append(",");
            sb.append(e.getCreatedAt()).append("\n");
        }

        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private String escapeCsv(String val) {
        if (val == null) return "";
        if (val.contains(",") || val.contains("\"") || val.contains("\n")) {
            return "\"" + val.replace("\"", "\"\"") + "\"";
        }
        return val;
    }
}
