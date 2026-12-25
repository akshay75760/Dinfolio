package com.dinfolio.weeklyreview.dto;

import com.dinfolio.analytics.dto.CategorySpendDto;
import com.dinfolio.analytics.dto.DailySpendDto;
import com.dinfolio.learning.dto.LearningItemDto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record WeeklyReportDto(
        LocalDate weekStartDate,
        LocalDate weekEndDate,
        LocalDate previousWeekStartDate,
        LocalDate previousWeekEndDate,
        int elapsedDays,
        boolean currentWeek,
        boolean futureWeek,
        BigDecimal totalExpense,
        BigDecimal previousWeekExpense,
        BigDecimal expenseDelta,
        Double expenseChangePct,
        BigDecimal dailyAverageExpense,
        String highestSpendingCategory,
        BigDecimal highestCategoryAmount,
        List<CategorySpendDto> categoryBreakdown,
        List<DailySpendDto> dailyExpenseTrend,
        int totalScheduledHabits,
        int totalCompletedHabits,
        double habitCompletionPct,
        HabitPerformanceDto bestPerformingHabit,
        HabitPerformanceDto mostMissedHabit,
        List<HabitPerformanceDto> habitBreakdown,
        int totalActivitiesLogged,
        List<ActivityTagSummaryDto> activityBreakdown,
        int learningGoalCount,
        int completedLearningGoals,
        double learningCompletionPct,
        List<LearningItemDto> learningItems,
        BigDecimal savingsContributions,
        BigDecimal savingsWithdrawals,
        BigDecimal netSavings,
        int contributionCount,
        int withdrawalCount,
        List<String> keyAchievements,
        List<String> attentionAreas
) {
    public record HabitPerformanceDto(
            Long targetId,
            String title,
            String category,
            int scheduledCount,
            int completedCount,
            int missedCount,
            double completionPct
    ) {}

    public record ActivityTagSummaryDto(
            String tag,
            long count,
            double sharePct
    ) {}
}
