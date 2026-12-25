package com.dinfolio.weeklyreview.dto;

import java.time.Instant;
import java.time.LocalDate;

public record WeeklyReviewDto(
        Long id,
        LocalDate weekStartDate,
        String wentWell,
        String lessonsLearned,
        String challenges,
        String improvements,
        String nextWeekPriorities,
        String personalNotes,
        Integer satisfactionRating,
        Instant createdAt,
        Instant updatedAt
) {}
