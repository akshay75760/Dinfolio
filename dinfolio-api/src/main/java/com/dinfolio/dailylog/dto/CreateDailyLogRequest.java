package com.dinfolio.dailylog.dto;

import com.dinfolio.dailylog.LogTag;
import com.dinfolio.dailylog.TimeSlot;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public record CreateDailyLogRequest(
        LocalDate logDate, // Optional: defaults to IST today if null

        @NotNull(message = "Tag is required")
        LogTag tag,

        @NotBlank(message = "Summary is required")
        String summary,

        TimeSlot timeSlot
) {}
