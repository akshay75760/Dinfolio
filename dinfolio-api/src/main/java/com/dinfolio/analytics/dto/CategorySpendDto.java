package com.dinfolio.analytics.dto;

import java.math.BigDecimal;

public record CategorySpendDto(
        String category,
        BigDecimal totalAmount,
        long transactionCount,
        double percentage
) {}
