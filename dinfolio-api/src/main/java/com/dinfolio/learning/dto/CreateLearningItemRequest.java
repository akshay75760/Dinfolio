package com.dinfolio.learning.dto;

import com.dinfolio.learning.ItemType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.time.LocalDate;

public record CreateLearningItemRequest(
        LocalDate weekStartDate, // Optional: auto-normalized to ISO Monday if null

        @NotBlank(message = "Title is required")
        String title,

        @NotNull(message = "Item type is required")
        ItemType itemType,

        @NotBlank(message = "Unit label is required (e.g. pages, chapters, hours)")
        String unitLabel,

        @NotNull(message = "Target units is required")
        @Positive(message = "Target units must be positive")
        Integer targetUnits,

        String notes
) {}
