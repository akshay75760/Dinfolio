package com.dinfolio.expense.dto;

import com.dinfolio.expense.PaymentMode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

public record UpdateExpenseRequest(
        @NotNull(message = "Amount is required")
        @Positive(message = "Amount must be greater than zero")
        BigDecimal amount,

        @NotBlank(message = "Category is required")
        @Size(max = 50, message = "Category cannot exceed 50 characters")
        String category,

        @NotNull(message = "Payment mode is required")
        PaymentMode paymentMode,

        @Size(max = 255, message = "Note cannot exceed 255 characters")
        String note,

        @NotNull(message = "Spent date is required")
        LocalDate spentDate
) {}
