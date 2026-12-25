package com.dinfolio.savings.dto;

import java.math.BigDecimal;
import java.util.List;

public record SavingsDashboardResponse(
        BigDecimal totalSaved,
        BigDecimal totalTarget,
        BigDecimal totalRemaining,
        double overallProgressPct,
        int activeCount,
        int completedCount,
        int archivedCount,
        List<SavingsGoalDto> goals
) {}
