package com.dinfolio.expense;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RecurringBillRepository extends JpaRepository<RecurringBill, Long> {

    List<RecurringBill> findByUserIdOrderByDueDayAscIdAsc(Long userId);

    Optional<RecurringBill> findByIdAndUserId(Long id, Long userId);
}
