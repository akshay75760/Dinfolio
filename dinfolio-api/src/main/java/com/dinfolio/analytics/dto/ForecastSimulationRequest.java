package com.dinfolio.analytics.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;

import java.math.BigDecimal;
import java.util.List;

public record ForecastSimulationRequest(
        String month,

        @DecimalMin(value = "-100.0", message = "Daily adjustment percentage cannot be below -100%")
        @DecimalMax(value = "500.0", message = "Daily adjustment percentage cannot exceed 500%")
        Double dailySpendAdjustmentPct,

        BigDecimal dailySpendAdjustmentAmount,

        @DecimalMin(value = "0.00", message = "Extra upcoming expense must be non-negative")
        BigDecimal extraUpcomingExpense,

        @DecimalMin(value = "0.00", message = "Planned budget override must be non-negative")
        BigDecimal plannedBudgetOverride,

        List<Long> excludedBillIds,

        List<Long> excludedEmiIds
) {}
