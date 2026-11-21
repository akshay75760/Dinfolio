package com.dinfolio.learning.dto;

import java.time.LocalDate;
import java.util.List;

public record WeeklyLearningResponse(
        LocalDate weekStartDate,
        double overallCoveragePct,
        List<LearningItemDto> items
) {}
