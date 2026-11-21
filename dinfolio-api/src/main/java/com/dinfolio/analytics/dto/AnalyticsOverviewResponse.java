package com.dinfolio.analytics.dto;

import java.math.BigDecimal;
import java.util.List;

public record AnalyticsOverviewResponse(
        String month,
        BigDecimal monthTotal,
        BigDecimal monthlyBudget,
        double budgetUsedPct,
        BigDecimal dailyAverage,
        int currentStreak,
        int bestStreak,
        List<CategorySpendDto> categorySpend,
        List<DailySpendDto> dailyTrend,
        List<TargetConsistencyDto> targetConsistency,
        List<WeeklyLearningCoverageDto> weeklyLearning
) {}
