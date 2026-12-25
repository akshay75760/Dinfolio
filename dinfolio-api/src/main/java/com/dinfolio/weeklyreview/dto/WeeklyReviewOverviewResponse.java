package com.dinfolio.weeklyreview.dto;

public record WeeklyReviewOverviewResponse(
        WeeklyReportDto report,
        WeeklyReviewDto review
) {}
