package com.dinfolio.calendar.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record UpdateCalendarEventRequest(
        @NotBlank(message = "Event title is required")
        @Size(max = 140, message = "Title must not exceed 140 characters")
        String title,

        @Size(max = 500, message = "Description must not exceed 500 characters")
        String description,

        @NotNull(message = "Start date is required")
        LocalDate startDate,

        @Size(max = 10)
        String startTime,

        LocalDate endDate,

        @Size(max = 10)
        String endTime,

        @Size(max = 40)
        String category,

        Boolean completed
) {}
