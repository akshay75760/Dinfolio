package com.dinfolio.calendar;

import com.dinfolio.calendar.dto.CalendarEventDto;
import com.dinfolio.calendar.dto.CalendarEventsResponse;
import com.dinfolio.calendar.dto.CreateCalendarEventRequest;
import com.dinfolio.calendar.dto.UpdateCalendarEventRequest;
import com.dinfolio.config.SecurityUtil;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.Set;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1/calendar")
@Tag(name = "Unified Life Calendar", description = "Aggregates bills, EMIs, dues, habits, learning, savings, daily logs, and personal events")
public class CalendarController {

    private final UnifiedCalendarService calendarService;

    public CalendarController(UnifiedCalendarService calendarService) {
        this.calendarService = calendarService;
    }

    @GetMapping
    @Operation(summary = "Get unified calendar events across modules for a date range")
    public ResponseEntity<CalendarEventsResponse> getEvents(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) String types
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        Set<CalendarSourceModule> filterTypes = null;
        if (types != null && !types.isBlank()) {
            filterTypes = Arrays.stream(types.split(","))
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .map(s -> {
                        try {
                            return CalendarSourceModule.valueOf(s.toUpperCase());
                        } catch (IllegalArgumentException ex) {
                            throw new IllegalArgumentException("Unsupported calendar event type: " + s);
                        }
                    })
                    .collect(Collectors.toSet());
        }
        return ResponseEntity.ok(calendarService.getEvents(userId, startDate, endDate, filterTypes));
    }

    @PostMapping("/events")
    @Operation(summary = "Create a personal calendar event")
    public ResponseEntity<CalendarEventDto> createPersonalEvent(@Valid @RequestBody CreateCalendarEventRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.status(HttpStatus.CREATED).body(calendarService.createPersonalEvent(userId, request));
    }

    @PutMapping("/events/{id}")
    @Operation(summary = "Update a personal calendar event")
    public ResponseEntity<CalendarEventDto> updatePersonalEvent(
            @PathVariable Long id,
            @Valid @RequestBody UpdateCalendarEventRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(calendarService.updatePersonalEvent(userId, id, request));
    }

    @PatchMapping("/events/{id}/toggle")
    @Operation(summary = "Toggle completion state of a personal calendar event")
    public ResponseEntity<CalendarEventDto> togglePersonalEvent(@PathVariable Long id) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(calendarService.togglePersonalEvent(userId, id));
    }

    @DeleteMapping("/events/{id}")
    @Operation(summary = "Delete a personal calendar event")
    public ResponseEntity<Void> deletePersonalEvent(@PathVariable Long id) {
        Long userId = SecurityUtil.getCurrentUserId();
        calendarService.deletePersonalEvent(userId, id);
        return ResponseEntity.noContent().build();
    }
}
