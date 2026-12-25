package com.dinfolio.analytics.dto;

public record ExpenseInsightDto(
        String id,
        String type,      // BUDGET, COMPARISON, CATEGORY, PEAK, ANOMALY, RECURRING, INFO
        String severity,  // CRITICAL, WARNING, POSITIVE, INFO
        String title,
        String message,
        String metric
) {}
