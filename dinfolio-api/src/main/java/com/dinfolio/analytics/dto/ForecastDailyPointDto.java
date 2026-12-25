package com.dinfolio.analytics.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record ForecastDailyPointDto(
        int day,
        LocalDate date,
        String label,
        BigDecimal actualCumulative,
        BigDecimal projectedCumulative
) {}
