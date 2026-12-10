package com.dinfolio.tiffin.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record TiffinDayDto(
        LocalDate date,
        boolean lunchReceived,
        String lunchTime,
        String lunchNote,
        BigDecimal lunchPrice,
        boolean dinnerReceived,
        String dinnerTime,
        String dinnerNote,
        BigDecimal dinnerPrice
) {}
