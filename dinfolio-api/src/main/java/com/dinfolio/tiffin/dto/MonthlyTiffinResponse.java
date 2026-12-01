package com.dinfolio.tiffin.dto;

import java.util.List;

public record MonthlyTiffinResponse(
        String month,
        int totalLunch,
        int totalDinner,
        int totalMeals,
        int daysWithMeals,
        List<TiffinDayDto> days
) {}
