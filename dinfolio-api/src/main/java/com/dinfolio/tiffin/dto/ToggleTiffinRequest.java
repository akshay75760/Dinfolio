package com.dinfolio.tiffin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import java.math.BigDecimal;
import java.time.LocalDate;

public record ToggleTiffinRequest(
        @NotNull(message = "Date is required")
        LocalDate date,

        @NotBlank(message = "Meal type is required (LUNCH or DINNER)")
        String mealType,

        Boolean received,

        String time,

        String note,

        @PositiveOrZero(message = "Price must be zero or positive")
        BigDecimal price
) {}
