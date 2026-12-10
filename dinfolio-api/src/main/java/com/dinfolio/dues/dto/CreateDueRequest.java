package com.dinfolio.dues.dto;

import com.dinfolio.dues.DueType;
import com.dinfolio.expense.PaymentMode;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;

public record CreateDueRequest(
        @NotNull(message = "Type is required (TO_PAY or TO_RECEIVE)")
        DueType type,

        @NotBlank(message = "Person name is required")
        @Size(max = 120, message = "Person name must be at most 120 characters")
        String personName,

        @NotNull(message = "Amount is required")
        @DecimalMin(value = "0.01", message = "Amount must be greater than zero")
        BigDecimal amount,

        @NotNull(message = "Transaction date is required")
        LocalDate transactionDate,

        LocalDate dueDate,

        @NotNull(message = "Payment mode is required")
        PaymentMode paymentMode,

        @Size(max = 255)
        String description
) {}
