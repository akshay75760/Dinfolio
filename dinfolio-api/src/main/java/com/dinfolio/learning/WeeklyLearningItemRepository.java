package com.dinfolio.learning;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface WeeklyLearningItemRepository extends JpaRepository<WeeklyLearningItem, Long> {

    List<WeeklyLearningItem> findByUserIdAndWeekStartDateOrderByStatusAscIdAsc(Long userId, LocalDate weekStartDate);

    List<WeeklyLearningItem> findByUserIdAndWeekStartDateBetweenOrderByWeekStartDateAscIdAsc(
            Long userId, LocalDate startDate, LocalDate endDate
    );

    Optional<WeeklyLearningItem> findByIdAndUserId(Long id, Long userId);

    @Query("SELECT w FROM WeeklyLearningItem w WHERE w.userId = :userId AND w.weekStartDate >= :startDate ORDER BY w.weekStartDate ASC, w.id ASC")
    List<WeeklyLearningItem> findItemsSince(
            @Param("userId") Long userId,
            @Param("startDate") LocalDate startDate
    );
}
