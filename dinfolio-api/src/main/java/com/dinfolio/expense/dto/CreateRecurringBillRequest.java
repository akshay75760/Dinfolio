package com.dinfolio.expense.dto;

import com.dinfolio.expense.Category;
import com.dinfolio.expense.PaymentMode;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record CreateRecurringBillRequest(
        @NotBlank(message = "Bill title is required")
        @Size(max = 120)
        String title,

        @NotNull(message = "Amount is required")
        @DecimalMin(value = "0.01", message = "Amount must be greater than zero")
        BigDecimal amount,

        @NotNull(message = "Category is required")
        Category category,

        @NotNull(message = "Payment mode is required")
        PaymentMode paymentMode,

        @Min(1) @Max(31)
        Integer dueDay
) {}
