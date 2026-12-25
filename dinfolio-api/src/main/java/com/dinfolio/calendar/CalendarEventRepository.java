package com.dinfolio.calendar;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface CalendarEventRepository extends JpaRepository<CalendarEvent, Long> {

    List<CalendarEvent> findByUserIdAndStartDateLessThanEqualAndEndDateGreaterThanEqualOrderByStartDateAscStartTimeAscIdAsc(
            Long userId, LocalDate rangeEnd, LocalDate rangeStart
    );

    Optional<CalendarEvent> findByIdAndUserId(Long id, Long userId);
}
