package com.dinfolio.learning.dto;

import com.dinfolio.learning.LearningStatus;

public record UpdateProgressRequest(
        Integer completedUnits,
        Integer delta, // e.g. +1
        LearningStatus status,
        String notes
) {}
