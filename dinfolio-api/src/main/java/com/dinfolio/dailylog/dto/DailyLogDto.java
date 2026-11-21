package com.dinfolio.dailylog.dto;

import com.dinfolio.dailylog.LogTag;
import com.dinfolio.dailylog.TimeSlot;
import java.time.Instant;
import java.time.LocalDate;

public record DailyLogDto(
        Long id,
        LocalDate logDate,
        LogTag tag,
        String summary,
        TimeSlot timeSlot,
        Instant createdAt
) {}
