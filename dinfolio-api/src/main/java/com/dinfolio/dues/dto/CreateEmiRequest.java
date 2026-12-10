package com.dinfolio.dues.dto;

import com.dinfolio.expense.PaymentMode;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record CreateEmiRequest(
        @NotBlank(message = "EMI title is required")
        @Size(max = 120)
        String title,

        @NotNull(message = "Monthly EMI amount is required")
        @DecimalMin(value = "0.01", message = "Amount must be greater than zero")
        BigDecimal monthlyAmount,

        @NotBlank(message = "Start month (YYYY-MM) is required")
        String startMonth,

        @NotNull(message = "Total months is required")
        @Min(1) @Max(360)
        Integer totalMonths,

        @Min(1) @Max(31)
        Integer dueDay,

        @NotNull(message = "Payment mode is required")
        PaymentMode paymentMode,

        @Size(max = 255)
        String description
) {}
