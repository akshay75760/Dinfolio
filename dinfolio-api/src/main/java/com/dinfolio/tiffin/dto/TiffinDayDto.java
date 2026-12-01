package com.dinfolio.tiffin.dto;

import java.time.LocalDate;

public record TiffinDayDto(
        LocalDate date,
        boolean lunchReceived,
        String lunchTime,
        boolean dinnerReceived,
        String dinnerTime
) {}
