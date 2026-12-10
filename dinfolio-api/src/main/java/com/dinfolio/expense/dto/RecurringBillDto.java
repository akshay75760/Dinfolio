package com.dinfolio.expense.dto;

import com.dinfolio.expense.PaymentMode;
import java.math.BigDecimal;

public record RecurringBillDto(
        Long id,
        String title,
        BigDecimal amount,
        String category,
        PaymentMode paymentMode,
        int dueDay,
        String lastLoggedMonth,
        boolean loggedThisMonth
) {}
