package com.dinfolio.dues.dto;

import com.dinfolio.expense.PaymentMode;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;

public record RepaymentRequest(
        @NotNull(message = "Repayment amount is required")
        @DecimalMin(value = "0.01", message = "Repayment amount must be greater than zero")
        BigDecimal amount,

        LocalDate repaymentDate,

        @NotNull(message = "Payment mode is required")
        PaymentMode paymentMode,

        @Size(max = 255)
        String note
) {}
