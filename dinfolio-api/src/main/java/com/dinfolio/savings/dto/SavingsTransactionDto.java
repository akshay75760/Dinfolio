package com.dinfolio.savings.dto;

import com.dinfolio.expense.PaymentMode;
import com.dinfolio.savings.SavingsTransactionType;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record SavingsTransactionDto(
        Long id,
        Long goalId,
        SavingsTransactionType type,
        BigDecimal amount,
        LocalDate transactionDate,
        PaymentMode paymentMode,
        String note,
        Instant createdAt
) {}
