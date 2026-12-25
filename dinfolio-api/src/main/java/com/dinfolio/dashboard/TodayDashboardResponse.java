package com.dinfolio.dashboard;

import com.dinfolio.calendar.dto.CalendarEventDto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record TodayDashboardResponse(
        LocalDate date,
        FinanceSummary finance,
        TargetSummary targets,
        List<LogItemDto> todayLogs,
        WeeklyLearningSummary weeklyLearning,
        ImprovementPulse pulse,
        WeeklySummary weeklySummary,
        List<CalendarEventDto> upcomingEvents
) {
    public record FinanceSummary(
            BigDecimal todayTotal,
            BigDecimal weekTotal,
            BigDecimal monthTotal,
            BigDecimal monthlyBudget,
            double budgetUsedPct
    ) {}

    public record TargetSummary(
            int completedCount,
            int totalActiveCount,
            double completionPct,
            List<TargetItemDto> items
    ) {}

    public record TargetItemDto(Long id, String title, String category, boolean completed) {}

    public record LogItemDto(Long id, String tag, String summary, String timeSlot) {}

    public record WeeklyLearningSummary(
            LocalDate weekStartDate,
            double overallCoveragePct,
            List<LearningItemDto> items
    ) {}

    public record LearningItemDto(
            Long id, String title, String itemType, String unitLabel,
            int completedUnits, int targetUnits, String status
    ) {}

    public record ImprovementPulse(
            int currentTargetStreakDays,
            BigDecimal monthSpendDeltaVsLastMonth,
            double monthSpendDeltaPct
    ) {}

    public record WeeklySummary(
            LocalDate weekStartDate,
            LocalDate weekEndDate,
            BigDecimal weeklyExpense,
            Double expenseChangePct,
            double habitCompletionPct,
            int totalActivitiesLogged,
            BigDecimal netSavings,
            double learningCompletionPct
    ) {}
}
