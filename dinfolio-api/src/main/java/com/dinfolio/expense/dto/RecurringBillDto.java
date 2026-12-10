package com.dinfolio.expense.dto;

import com.dinfolio.expense.Category;
import com.dinfolio.expense.PaymentMode;
import java.math.BigDecimal;

public record RecurringBillDto(
        Long id,
        String title,
        BigDecimal amount,
        Category category,
        PaymentMode paymentMode,
        int dueDay,
        String lastLoggedMonth,
        boolean loggedThisMonth
) {}
