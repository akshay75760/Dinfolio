package com.dinfolio.analytics.dto;

import java.math.BigDecimal;

public record CategoryComparisonDto(
        String category,
        BigDecimal currentMonth,
        BigDecimal previousMonth
) {}
