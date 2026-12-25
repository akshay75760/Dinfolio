package com.dinfolio.savings;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SavingsTransactionRepository extends JpaRepository<SavingsTransaction, Long> {

    List<SavingsTransaction> findByUserIdOrderByTransactionDateDescIdDesc(Long userId);

    List<SavingsTransaction> findByGoalIdAndUserIdOrderByTransactionDateDescIdDesc(Long goalId, Long userId);

    Optional<SavingsTransaction> findByIdAndUserId(Long id, Long userId);

    void deleteByGoalIdAndUserId(Long goalId, Long userId);
}
