package com.dinfolio.target.dto;

import com.dinfolio.target.TargetFrequency;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record UpdateTargetRequest(
        @NotBlank(message = "Title is required")
        @Size(max = 120, message = "Title cannot exceed 120 characters")
        String title,

        @Size(max = 40, message = "Category cannot exceed 40 characters")
        String category,

        TargetFrequency frequency,

        @Size(max = 100, message = "Days of week string cannot exceed 100 characters")
        String daysOfWeek,

        LocalDate targetDate,

        Integer sortOrder,

        Boolean isActive
) {}
