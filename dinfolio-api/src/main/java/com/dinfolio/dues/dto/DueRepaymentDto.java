package com.dinfolio.dues.dto;

import com.dinfolio.expense.PaymentMode;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record DueRepaymentDto(
        Long id,
        Long dueId,
        BigDecimal amount,
        LocalDate repaymentDate,
        PaymentMode paymentMode,
        String note,
        String recordType,
        Instant createdAt
) {}
