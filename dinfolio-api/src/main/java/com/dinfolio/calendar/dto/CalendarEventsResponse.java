package com.dinfolio.calendar.dto;

import com.dinfolio.calendar.CalendarSourceModule;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public record CalendarEventsResponse(
        LocalDate startDate,
        LocalDate endDate,
        List<CalendarEventDto> events,
        Map<CalendarSourceModule, Long> countsByModule
) {}
