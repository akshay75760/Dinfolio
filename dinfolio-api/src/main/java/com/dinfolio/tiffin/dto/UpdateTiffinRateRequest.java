package com.dinfolio.tiffin.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import java.math.BigDecimal;

public record UpdateTiffinRateRequest(
        @NotNull(message = "Meal rate is required")
        @PositiveOrZero(message = "Meal rate must be zero or positive")
        BigDecimal rate
) {}
