package com.dinfolio.tiffin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public record ToggleTiffinRequest(
        @NotNull(message = "Date is required")
        LocalDate date,

        @NotBlank(message = "Meal type is required (LUNCH or DINNER)")
        String mealType,

        Boolean received,

        String time,

        String note
) {}
