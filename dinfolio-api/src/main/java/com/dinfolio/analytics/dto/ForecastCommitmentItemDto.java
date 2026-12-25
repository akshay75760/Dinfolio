package com.dinfolio.analytics.dto;

import java.math.BigDecimal;

public record ForecastCommitmentItemDto(
        Long id,
        String commitmentType,
        String title,
        BigDecimal amount,
        String category,
        int dueDay,
        boolean alreadyPaid,
        boolean includedInForecast
) {}
