package com.dinfolio.dailylog;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface DailyLogRepository extends JpaRepository<DailyLog, Long> {

    List<DailyLog> findByUserIdAndLogDateOrderByCreatedAtAsc(Long userId, LocalDate logDate);

    List<DailyLog> findByUserIdAndLogDateBetweenOrderByLogDateAscCreatedAtAsc(Long userId, LocalDate start, LocalDate end);

    Optional<DailyLog> findByIdAndUserId(Long id, Long userId);
}
