package com.dinfolio.dues.dto;

import com.dinfolio.dues.DueStatus;
import com.dinfolio.dues.DueType;
import com.dinfolio.expense.PaymentMode;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record DueEntryDto(
        Long id,
        DueType type,
        String personName,
        BigDecimal amount,
        BigDecimal paidAmount,
        BigDecimal remainingBalance,
        double progressPct,
        DueStatus status,
        LocalDate transactionDate,
        LocalDate dueDate,
        PaymentMode paymentMode,
        String description,
        Instant createdAt,
        List<DueRepaymentDto> repayments
) {}
