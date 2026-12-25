package com.dinfolio.calendar.dto;

import com.dinfolio.calendar.CalendarActionType;
import com.dinfolio.calendar.CalendarEventStatus;
import com.dinfolio.calendar.CalendarSourceModule;

import java.math.BigDecimal;
import java.time.LocalDate;

public record CalendarEventDto(
        String eventId,
        Long sourceId,
        CalendarSourceModule sourceModule,
        String title,
        String description,
        LocalDate startDate,
        String startTime,
        LocalDate endDate,
        String endTime,
        String category,
        CalendarEventStatus status,
        boolean completed,
        BigDecimal amount,
        String sourceRoute,
        CalendarActionType actionType,
        String actionContext
) {}
