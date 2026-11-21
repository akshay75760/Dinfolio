package com.dinfolio.expense.dto;

import com.dinfolio.expense.Category;
import com.dinfolio.expense.PaymentMode;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record ExpenseDto(
        Long id,
        BigDecimal amount,
        Category category,
        PaymentMode paymentMode,
        String note,
        LocalDate spentDate,
        Instant createdAt
) {}
