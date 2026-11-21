package com.dinfolio.target.dto;

import java.time.LocalDate;
import java.util.List;

public record TodayTargetsResponse(
        LocalDate date,
        int completedCount,
        int totalCount,
        double scorePct,
        int currentStreak,
        int bestStreak,
        List<TodayTargetItemDto> items
) {}
