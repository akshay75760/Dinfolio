package com.dinfolio.dues.dto;

import java.math.BigDecimal;
import java.util.List;

public record EmiDashboardResponse(
        BigDecimal monthlyEmiTotal,
        BigDecimal totalRemainingBalance,
        int activeEmiCount,
        int overdueEmiCount,
        BigDecimal overdueEmiAmount,
        List<EmiPlanDto> emis
) {}
