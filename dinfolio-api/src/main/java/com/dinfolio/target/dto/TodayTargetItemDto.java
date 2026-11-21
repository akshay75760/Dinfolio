package com.dinfolio.target.dto;

import com.dinfolio.target.TargetFrequency;

public record TodayTargetItemDto(
        Long id,
        String title,
        String category,
        boolean completed,
        int sortOrder,
        TargetFrequency frequency,
        String daysOfWeek
) {}
