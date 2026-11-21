package com.dinfolio.target;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DailyTargetRepository extends JpaRepository<DailyTarget, Long> {

    List<DailyTarget> findByUserIdAndIsActiveTrueOrderBySortOrderAscIdAsc(Long userId);

    List<DailyTarget> findByUserIdOrderByIsActiveDescSortOrderAscIdAsc(Long userId);

    Optional<DailyTarget> findByIdAndUserId(Long id, Long userId);

    long countByUserIdAndIsActiveTrue(Long userId);
}
