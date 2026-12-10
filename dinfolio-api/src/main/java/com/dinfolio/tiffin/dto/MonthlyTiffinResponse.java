package com.dinfolio.tiffin.dto;

import java.math.BigDecimal;
import java.util.List;

public record MonthlyTiffinResponse(
        String month,
        int totalLunch,
        int totalDinner,
        int totalMeals,
        int daysWithMeals,
        BigDecimal mealRate,
        BigDecimal estimatedBill,
        List<TiffinDayDto> days
) {}
