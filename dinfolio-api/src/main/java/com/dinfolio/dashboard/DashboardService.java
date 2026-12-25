package com.dinfolio.dashboard;

import com.dinfolio.common.DateUtil;
import com.dinfolio.dailylog.DailyLog;
import com.dinfolio.dailylog.DailyLogRepository;
import com.dinfolio.expense.ExpenseRepository;
import com.dinfolio.expense.MonthlyBudget;
import com.dinfolio.expense.MonthlyBudgetRepository;
import com.dinfolio.learning.LearningService;
import com.dinfolio.learning.dto.WeeklyLearningResponse;
import com.dinfolio.target.TargetService;
import com.dinfolio.target.dto.TodayTargetsResponse;
import com.dinfolio.calendar.UnifiedCalendarService;
import com.dinfolio.calendar.dto.CalendarEventDto;
import com.dinfolio.weeklyreview.WeeklyLifeReportService;
import com.dinfolio.weeklyreview.dto.WeeklyReportDto;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

@Service
public class DashboardService {

    private final ExpenseRepository expenseRepository;
    private final MonthlyBudgetRepository monthlyBudgetRepository;
    private final TargetService targetService;
    private final DailyLogRepository dailyLogRepository;
    private final LearningService learningService;
    private final WeeklyLifeReportService weeklyLifeReportService;
    private final UnifiedCalendarService unifiedCalendarService;

    public DashboardService(
            ExpenseRepository expenseRepository,
            MonthlyBudgetRepository monthlyBudgetRepository,
            TargetService targetService,
            DailyLogRepository dailyLogRepository,
            LearningService learningService,
            WeeklyLifeReportService weeklyLifeReportService,
            UnifiedCalendarService unifiedCalendarService
    ) {
        this.expenseRepository = expenseRepository;
        this.monthlyBudgetRepository = monthlyBudgetRepository;
        this.targetService = targetService;
        this.dailyLogRepository = dailyLogRepository;
        this.learningService = learningService;
        this.weeklyLifeReportService = weeklyLifeReportService;
        this.unifiedCalendarService = unifiedCalendarService;
    }

    @Transactional(readOnly = true)
    public TodayDashboardResponse getTodayDashboard(Long userId, LocalDate date) {
        LocalDate queryDate = date != null ? date : DateUtil.todayIst();
        YearMonth currentYm = YearMonth.from(queryDate);
        LocalDate monthStart = currentYm.atDay(1);
        LocalDate monthEnd = currentYm.atEndOfMonth();
        LocalDate weekMonday = DateUtil.toWeekMonday(queryDate);
        LocalDate weekSunday = weekMonday.plusDays(6);

        // 1. Finance strip
        BigDecimal todayTotal = expenseRepository.sumAmountByDate(userId, queryDate);
        BigDecimal weekTotal = expenseRepository.sumAmountByDateRange(userId, weekMonday, weekSunday);
        BigDecimal monthTotal = expenseRepository.sumAmountByDateRange(userId, monthStart, monthEnd);
        BigDecimal monthlyBudget = monthlyBudgetRepository
                .findByUserIdAndBudgetMonth(userId, currentYm.toString())
                .map(MonthlyBudget::getAmount)
                .orElse(BigDecimal.ZERO);

        double budgetUsedPct = 0.0;
        if (monthlyBudget.compareTo(BigDecimal.ZERO) > 0) {
            budgetUsedPct = monthTotal.divide(monthlyBudget, 4, RoundingMode.HALF_UP)
                    .multiply(BigDecimal.valueOf(100))
                    .doubleValue();
        }

        TodayDashboardResponse.FinanceSummary financeSummary = new TodayDashboardResponse.FinanceSummary(
                todayTotal,
                weekTotal,
                monthTotal,
                monthlyBudget,
                budgetUsedPct
        );

        // 2. Targets checklist
        TodayTargetsResponse targetResp = targetService.getTodayTargets(userId, queryDate);
        List<TodayDashboardResponse.TargetItemDto> targetItems = targetResp.items().stream()
                .map(t -> new TodayDashboardResponse.TargetItemDto(t.id(), t.title(), t.category(), t.completed()))
                .toList();

        TodayDashboardResponse.TargetSummary targetSummary = new TodayDashboardResponse.TargetSummary(
                targetResp.completedCount(),
                targetResp.totalCount(),
                targetResp.scorePct(),
                targetItems
        );

        // 3. Today Activity Logs
        List<DailyLog> logs = dailyLogRepository.findByUserIdAndLogDateOrderByCreatedAtAsc(userId, queryDate);
        List<TodayDashboardResponse.LogItemDto> todayLogs = logs.stream()
                .map(l -> new TodayDashboardResponse.LogItemDto(
                        l.getId(),
                        l.getTag().name(),
                        l.getSummary(),
                        l.getTimeSlot() != null ? l.getTimeSlot().name() : null
                ))
                .toList();

        // 4. Weekly Learning Strip
        WeeklyLearningResponse learningResp = learningService.getWeeklyItems(userId, weekMonday);
        List<TodayDashboardResponse.LearningItemDto> learningItems = learningResp.items().stream()
                .map(item -> new TodayDashboardResponse.LearningItemDto(
                        item.id(),
                        item.title(),
                        item.itemType().name(),
                        item.unitLabel(),
                        item.completedUnits(),
                        item.targetUnits(),
                        item.status().name()
                ))
                .toList();

        TodayDashboardResponse.WeeklyLearningSummary weeklyLearning = new TodayDashboardResponse.WeeklyLearningSummary(
                weekMonday,
                learningResp.overallCoveragePct(),
                learningItems
        );

        // 5. Improvement Pulse
        YearMonth lastYm = currentYm.minusMonths(1);
        LocalDate lastMonthStart = lastYm.atDay(1);
        int dayOfMonth = Math.min(queryDate.getDayOfMonth(), lastYm.lengthOfMonth());
        LocalDate lastMonthSameDay = lastYm.atDay(dayOfMonth);
        BigDecimal lastMonthSpend = expenseRepository.sumAmountByDateRange(userId, lastMonthStart, lastMonthSameDay);

        BigDecimal spendDelta = monthTotal.subtract(lastMonthSpend);
        double deltaPct = 0.0;
        if (lastMonthSpend.compareTo(BigDecimal.ZERO) > 0) {
            deltaPct = spendDelta.divide(lastMonthSpend, 4, RoundingMode.HALF_UP)
                    .multiply(BigDecimal.valueOf(100))
                    .doubleValue();
        }

        TodayDashboardResponse.ImprovementPulse pulse = new TodayDashboardResponse.ImprovementPulse(
                targetResp.currentStreak(),
                spendDelta,
                deltaPct
        );

        WeeklyReportDto weeklyReport = weeklyLifeReportService.buildReport(userId, weekMonday, queryDate);
        TodayDashboardResponse.WeeklySummary weeklySummary = new TodayDashboardResponse.WeeklySummary(
                weeklyReport.weekStartDate(),
                weeklyReport.weekEndDate(),
                weeklyReport.totalExpense(),
                weeklyReport.expenseChangePct(),
                weeklyReport.habitCompletionPct(),
                weeklyReport.totalActivitiesLogged(),
                weeklyReport.netSavings(),
                weeklyReport.learningCompletionPct()
        );

        List<CalendarEventDto> upcomingEvents = unifiedCalendarService.getImportantUpcomingEvents(userId, queryDate);

        return new TodayDashboardResponse(
                queryDate,
                financeSummary,
                targetSummary,
                todayLogs,
                weeklyLearning,
                pulse,
                weeklySummary,
                upcomingEvents
        );
    }
}
