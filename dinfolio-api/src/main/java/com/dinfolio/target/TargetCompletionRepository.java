package com.dinfolio.target;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface TargetCompletionRepository extends JpaRepository<TargetCompletion, Long> {

    Optional<TargetCompletion> findByTargetIdAndCompletedDate(Long targetId, LocalDate completedDate);

    List<TargetCompletion> findByUserIdAndCompletedDate(Long userId, LocalDate completedDate);

    List<TargetCompletion> findByUserIdAndIsCompletedTrueAndCompletedDateBetween(Long userId, LocalDate startDate, LocalDate endDate);

    @Modifying
    @Query("DELETE FROM TargetCompletion tc WHERE tc.targetId = :targetId")
    void deleteByTargetId(@Param("targetId") Long targetId);

    @Query("SELECT tc.completedDate, COUNT(tc) " +
           "FROM TargetCompletion tc " +
           "WHERE tc.userId = :userId AND tc.isCompleted = true AND tc.completedDate >= :startDate " +
           "GROUP BY tc.completedDate " +
           "ORDER BY tc.completedDate DESC")
    List<Object[]> countCompletedTargetsByDateSince(
            @Param("userId") Long userId,
            @Param("startDate") LocalDate startDate
    );
}
