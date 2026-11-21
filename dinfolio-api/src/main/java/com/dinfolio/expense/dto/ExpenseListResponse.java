package com.dinfolio.expense.dto;

import java.math.BigDecimal;
import java.util.List;

public record ExpenseListResponse(
        BigDecimal todayTotal,
        BigDecimal monthTotal,
        BigDecimal monthlyBudget,
        double budgetUsedPct,
        List<ExpenseDto> items
) {}
