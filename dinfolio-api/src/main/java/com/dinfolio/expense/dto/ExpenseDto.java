package com.dinfolio.expense.dto;

import com.dinfolio.expense.PaymentMode;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record ExpenseDto(
        Long id,
        BigDecimal amount,
        String category,
        PaymentMode paymentMode,
        String note,
        LocalDate spentDate,
        Instant createdAt
) {}
