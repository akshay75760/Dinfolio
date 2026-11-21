package com.dinfolio.analytics.dto;

import java.time.LocalDate;

public record WeeklyLearningCoverageDto(
        LocalDate weekStartDate,
        String itemType,
        int completedUnits,
        int targetUnits,
        double coveragePct
) {}
