package com.dinfolio.auth.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import java.math.BigDecimal;

public record UpdateBudgetRequest(
        @NotNull(message = "Monthly budget is required")
        @PositiveOrZero(message = "Monthly budget must be zero or positive")
        BigDecimal monthlyBudget,
        String month
) {}
