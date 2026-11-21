package com.dinfolio.analytics.dto;

import java.time.LocalDate;

public record TargetConsistencyDto(
        LocalDate date,
        int completedCount,
        int totalActive,
        double scorePct
) {}
