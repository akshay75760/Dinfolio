package com.dinfolio.dues.dto;

import com.dinfolio.expense.PaymentMode;
import java.math.BigDecimal;
import java.util.List;

public record EmiPlanDto(
        Long id,
        String title,
        BigDecimal monthlyAmount,
        String startMonth,
        String endMonth,
        int totalMonths,
        int paidMonthsCount,
        int overdueMonthsCount,
        int dueDay,
        PaymentMode paymentMode,
        String description,
        BigDecimal totalAmount,
        BigDecimal totalPaidAmount,
        BigDecimal totalRemainingAmount,
        double progressPct,
        String currentStatus, // SETTLED, OVERDUE, PENDING, UPCOMING, COMPLETED
        List<EmiMonthDto> months
) {}
