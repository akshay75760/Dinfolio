package com.dinfolio.savings.dto;

import com.dinfolio.expense.PaymentMode;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public record SavingsTransactionRequest(
        @NotNull(message = "Amount is required")
        @DecimalMin(value = "0.01", message = "Amount must be greater than zero")
        BigDecimal amount,

        LocalDate transactionDate,

        @NotNull(message = "Payment mode is required")
        PaymentMode paymentMode,

        @Size(max = 255, message = "Note must not exceed 255 characters")
        String note
) {}
