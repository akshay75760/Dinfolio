package com.dinfolio.analytics.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record DailySpendDto(
        LocalDate date,
        BigDecimal dailyTotal
) {}
