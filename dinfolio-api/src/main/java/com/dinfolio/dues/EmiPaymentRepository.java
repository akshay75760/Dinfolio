package com.dinfolio.dues;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface EmiPaymentRepository extends JpaRepository<EmiPayment, Long> {

    List<EmiPayment> findByUserId(Long userId);

    List<EmiPayment> findByEmiIdAndUserId(Long emiId, Long userId);

    Optional<EmiPayment> findByEmiIdAndUserIdAndPaidMonth(Long emiId, Long userId, String paidMonth);

    void deleteByEmiIdAndUserId(Long emiId, Long userId);
}
