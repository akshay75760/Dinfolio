package com.dinfolio.expense.dto;

import java.math.BigDecimal;
import java.util.List;

public record ExpenseListResponse(
        BigDecimal todayTotal,
        BigDecimal weekTotal,
        BigDecimal monthTotal,
        BigDecimal overallMonthTotal,
        BigDecimal monthlyBudget,
        double budgetUsedPct,
        List<ExpenseDto> items
) {}
