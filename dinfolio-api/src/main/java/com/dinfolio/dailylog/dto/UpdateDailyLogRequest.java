package com.dinfolio.dailylog.dto;

import com.dinfolio.dailylog.LogTag;
import com.dinfolio.dailylog.TimeSlot;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public record UpdateDailyLogRequest(
        @NotNull(message = "Log date is required")
        LocalDate logDate,

        @NotNull(message = "Tag is required")
        LogTag tag,

        @NotBlank(message = "Summary is required")
        String summary,

        TimeSlot timeSlot
) {}
