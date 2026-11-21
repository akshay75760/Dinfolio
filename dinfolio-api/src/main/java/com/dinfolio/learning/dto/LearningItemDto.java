package com.dinfolio.learning.dto;

import com.dinfolio.learning.ItemType;
import com.dinfolio.learning.LearningStatus;
import java.time.Instant;
import java.time.LocalDate;

public record LearningItemDto(
        Long id,
        LocalDate weekStartDate,
        String title,
        ItemType itemType,
        String unitLabel,
        int targetUnits,
        int completedUnits,
        double progressPct,
        LearningStatus status,
        String notes,
        Instant updatedAt
) {}
