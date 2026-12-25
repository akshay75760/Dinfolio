package com.dinfolio.weeklyreview.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record SaveWeeklyReviewRequest(
        LocalDate weekStartDate,

        @Size(max = 2000, message = "Went well section must not exceed 2000 characters")
        String wentWell,

        @Size(max = 2000, message = "Lessons learned section must not exceed 2000 characters")
        String lessonsLearned,

        @Size(max = 2000, message = "Challenges section must not exceed 2000 characters")
        String challenges,

        @Size(max = 2000, message = "Improvements section must not exceed 2000 characters")
        String improvements,

        @Size(max = 2000, message = "Priorities section must not exceed 2000 characters")
        String nextWeekPriorities,

        @Size(max = 2000, message = "Personal notes must not exceed 2000 characters")
        String personalNotes,

        @Min(value = 1, message = "Satisfaction rating must be between 1 and 5")
        @Max(value = 5, message = "Satisfaction rating must be between 1 and 5")
        Integer satisfactionRating
) {}
