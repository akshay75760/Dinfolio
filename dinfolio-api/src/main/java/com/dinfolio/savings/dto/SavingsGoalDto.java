package com.dinfolio.savings.dto;

import com.dinfolio.savings.SavingsGoalStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record SavingsGoalDto(
        Long id,
        String name,
        BigDecimal targetAmount,
        BigDecimal savedAmount,
        BigDecimal remainingAmount,
        double progressPct,
        LocalDate deadline,
        Long daysRemaining,
        boolean overdue,
        BigDecimal suggestedMonthlySaving,
        String category,
        String description,
        SavingsGoalStatus status,
        BigDecimal totalContributions,
        BigDecimal totalWithdrawals,
        Instant createdAt,
        Instant updatedAt,
        List<SavingsTransactionDto> transactions
) {}
