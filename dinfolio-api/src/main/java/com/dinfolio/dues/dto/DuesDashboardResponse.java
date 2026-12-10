package com.dinfolio.dues.dto;

import java.math.BigDecimal;
import java.util.List;

public record DuesDashboardResponse(
        BigDecimal toPayTotal,
        BigDecimal toReceiveTotal,
        BigDecimal netBalance,
        int pendingCount,
        int overdueCount,
        List<DueEntryDto> entries
) {}
