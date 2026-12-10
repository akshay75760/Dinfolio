package com.dinfolio.dues.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record EmiMonthDto(
        String month,
        String status, // SETTLED, OVERDUE, PENDING, UPCOMING
        LocalDate paidDate,
        BigDecimal amount
) {}
