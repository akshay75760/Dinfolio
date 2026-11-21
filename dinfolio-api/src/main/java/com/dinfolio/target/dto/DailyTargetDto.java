package com.dinfolio.target.dto;

import com.dinfolio.target.TargetFrequency;
import java.time.LocalDate;

public record DailyTargetDto(
        Long id,
        String title,
        String category,
        boolean isActive,
        int sortOrder,
        TargetFrequency frequency,
        String daysOfWeek,
        LocalDate targetDate
) {}
