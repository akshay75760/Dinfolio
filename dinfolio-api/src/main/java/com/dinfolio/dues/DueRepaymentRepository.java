package com.dinfolio.dues;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DueRepaymentRepository extends JpaRepository<DueRepayment, Long> {

    List<DueRepayment> findByUserIdOrderByRepaymentDateDescIdDesc(Long userId);

    List<DueRepayment> findByDueIdAndUserIdOrderByRepaymentDateDescIdDesc(Long dueId, Long userId);

    Optional<DueRepayment> findByIdAndUserId(Long id, Long userId);

    void deleteByDueIdAndUserId(Long dueId, Long userId);
}
